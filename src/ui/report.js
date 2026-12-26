// The report after a battle: what each side did, the best squads, and how the score went.
// It listens to the fighting from outside (kill, wound, addSquad and step are wrapped), so no other file has to call it.
// Everything it knows is in battle.report as plain numbers and texts, squads by their id: it can be saved and loaded with the battle.
// It opens by itself with any result screen: whenever #panel appears while battle.over is set. Other modes may add lines with reportRow().
'use strict';
let unitPortrait; // also draws the pictures on the cards and in the production menu, see ui.js
const REPORT = {
  every: 5,                        // seconds between two points of the curves
  star: 60, flag: 30,              // what taking a flag counts for a squad, in manpower; what it brought down counts by its price
  list: 5,                         // squads shown before "모두 보기"
  color: ['#c08a00', '#4a78b8'],   // the flags' colours, dark enough for thin lines on white
};
let reportRow; // reportRow(name, first side, second side): one more line in the comparison of this battle, or a new value for that line
{
  const side = () => ({ raised: 0, wiped: 0, down: 0, tanks: 0, flags: 0, stray: 0, strayTanks: 0 }); // down, tanks: what this side brought down; stray: the part no squad gets credit for (bombs, mines)
  const now = () => battle.report || (battle.report = { sides: [side(), side()], squads: {}, flow: [], next: 0, owner: POINTS.map(p => p.owner), stars: POINTS.map(p => p.kind === 'victory' ? [[0, p.owner]] : null), rows: [], shut: false });
  function noteOf(s) {
    const all = now().squads;
    return all[s.id] || (all[s.id] = { team: s.team, type: s.type, name: s.name, look: s.men[0]?.look ?? lookOf(s.team, s.type), vehicle: !!s.men[0]?.vehicle, down: 0, tanks: 0, flags: 0, lost: 0, worth: 0, rank: 0, gone: false });
  }

  /* ---------- listening ---------- */
  const add = addSquad, hurt = wound, fell = kill, go = step;
  addSquad = (...a) => { const s = add(...a); if (!now().shut) { noteOf(s); now().sides[s.team].raised++; } return s; };
  wound = (o, damage, by) => { hurt(o, damage, by); if (o.hp <= 0) o.slayer = by && by.team !== o.team ? by.id : -1; };
  kill = o => {
    const s = o.squad, r = now();
    if (r.shut || !s.men.includes(o)) return fell(o);
    const mine = noteOf(s), us = r.sides[1 - s.team], by = r.squads[o.slayer], what = o.vehicle ? 'tanks' : 'down';
    mine.lost++; us[what]++;
    if (by) { by[what]++; by.worth += priceOf(s.type) / s.size; } else us[o.vehicle ? 'strayTanks' : 'stray']++;
    fell(o);
    if (!s.men.length) { mine.gone = true; mine.rank = s.rank; r.sides[s.team].wiped++; }
  };
  step = dt => { go(dt); listen(); };
  function listen() { // after every step
    const r = now();
    if (r.shut) return;
    POINTS.forEach((p, k) => {
      if (p.owner === r.owner[k]) return;
      r.owner[k] = p.owner;
      if (r.stars[k]) r.stars[k].push([battle.time, p.owner]);
      if (p.owner === NONE) return;
      r.sides[p.owner].flags++;
      for (const s of squads) if (s.team === p.owner && s.men.length && s.state !== 'retreat' && !s.inside && s.men.some(m => !m.vehicle && Math.hypot(m.x - p.x, m.y - p.y) < (p.kind === 'base' ? 6 : MATCH.radius))) { const n = noteOf(s); n.flags++; n.worth += p.kind === 'victory' ? REPORT.star : REPORT.flag; }
    });
    if (battle.time >= r.next || (battle.over && !r.ended)) {
      r.next = battle.time + REPORT.every; r.ended = !!battle.over;
      r.flow.push([battle.time, score[0], score[1], fielded(0), fielded(1)]);
      for (const s of squads) if (s.men.length) { const n = noteOf(s); n.rank = s.rank; n.look = s.men[0].look; } // the launcher of a rocket team changes hands
    }
  }
  reportRow = (name, a, b) => { const rows = now().rows, old = rows.find(q => q[0] === name); if (old) { old[1] = a; old[2] = b; } else rows.push([name, a, b]); };

  /* ---------- the page ---------- */
  const box = $('report'), panel = $('panel'), page = panel.querySelector('section');
  const names = () => battle.watch ? [factionOf(0).name, factionOf(1).name] : me ? ['적', '아군'] : ['아군', '적'];
  const span = t => { t = Math.round(t); return t < 60 ? `${t}초` : `${Math.floor(t / 60)}분 ${t % 60}초`; };
  const chip = t => `<i class="chip" style="background:${REPORT.color[t]}"></i>`;
  const badge = n => n.rank ? ` <span class="rank">${stripes(n.rank)}</span>` : '';
  const safe = text => String(text).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
  let shown = null, whole = false, view = 1, spot = -1; // shown: the report on the page; view: 1 score, 3 men in the field; spot: the point of the curve looked at

  function aheadTime(r, t, end) { // seconds that side held more stars than the other, which is what costs the other its score
    const lists = r.stars.filter(Boolean), times = [...new Set(lists.flatMap(l => l.map(q => q[0])))].sort((a, b) => a - b);
    let sum = 0;
    times.forEach((from, k) => {
      const held = lists.map(l => l.filter(q => q[0] <= from).at(-1)[1]), d = held.filter(o => o === t).length - held.filter(o => o === 1 - t).length;
      if (d > 0) sum += (times[k + 1] ?? end) - from;
    });
    return sum;
  }
  function deeds(n) { // one sentence about the best squad
    const did = [n.down && `적 ${n.down}명`, n.tanks && (atSea() ? `배 ${n.tanks}척` : `차량 ${n.tanks}대`)].filter(Boolean).join('과 ');
    return `${did ? did + (n.tanks && !atSea() ? '를' : '을') + ' 쓰러뜨' : ''}${did ? (n.flags ? '리고 ' : '렸습니다. ') : ''}${n.flags ? `거점을 ${n.flags}번 점령했습니다. ` : ''}${n.gone ? '마지막에는 전멸했습니다.' : n.vehicle ? '끝까지 살아남았습니다.' : n.lost ? `병사 ${n.lost}명을 잃고 살아남았습니다.` : '한 명도 잃지 않았습니다.'}`;
  }
  function portrait(canvas, n) { // the squad's own picture from the battlefield, turned half towards the reader
    const pose = { mg: POSE_MG, mortar: POSE_MORTAR, at: POSE_AT, rocket: POSE_AIM, flamer: POSE_AIM }[n.type] ?? POSE_KNEEL;
    const flag = n.flag ?? flagOf(n.team), parts = n.type in SHIPS ? shipPortrait(n.type, flag) : n.type in CARS ? [carFrames[n.type].hull[(flag * TANK_DIRS + 2) * 2], carFrames[n.type].gun[flag * TANK_DIRS + 2]] : n.vehicle ? [tracked(n.type)[0][(flag * TANK_DIRS + 2) * 2], tracked(n.type)[1][flag * TANK_DIRS + 2]] : [soldierFrames[frameOf(n.look, 0, pose)]];
    let x0 = 99, y0 = 99, x1 = -99, y1 = -99;
    for (const f of parts) for (let k = 0; k < f.n; k++) { x0 = Math.min(x0, f.x[k]); x1 = Math.max(x1, f.x[k]); y0 = Math.min(y0, f.y[k]); y1 = Math.max(y1, f.y[k]); }
    const size = Math.max(x1 - x0, y1 - y0) + 7, g = canvas.getContext('2d');
    canvas.width = canvas.height = size;
    const img = g.createImageData(size, size), out = new Uint32Array(img.data.buffer), ox = (size - x1 - x0) >> 1, oy = (size - y1 - y0) >> 1;
    for (const f of parts) for (let k = 0; k < f.n; k++) out[(f.y[k] + oy) * size + f.x[k] + ox] = f.c[k];
    g.putImageData(img, 0, 0);
  }
  unitPortrait = portrait;
  function best(r, t) { return Object.values(r.squads).filter(n => n.team === t && n.worth > 0).sort((a, b) => b.worth - a.worth)[0]; }

  function open() {
    const r = now(), end = battle.time, who = names(), both = battle.watch ? [0, 1] : [me], order = [me, 1 - me]; // the reader's own side first
    r.shut = true; // the fighting goes on behind the panel, but it no longer counts
    shown = { r, end, who, both: !!battle.watch }; whole = false; spot = -1;
    view = r.flow.some(f => f[1] !== r.flow[0][1] || f[2] !== r.flow[0][2]) ? 1 : 3; // a mission may be won without the score moving
    const [a, b] = order.map(t => r.sides[t]), stars = !battle.mission && r.stars.some(Boolean), top = both.map(t => best(r, t)).filter(Boolean), foe = !battle.watch && best(r, 1 - me);
    const rows = atSea() ? [...(chart.beach ? [['쓰러뜨린 병사', a.down, b.down]] : []), [chart.beach ? '부순 배와 차량' : '격침한 배', a.tanks, b.tanks], [chart.beach ? '잃은 분대와 배' : '잃은 배', a.wiped, b.wiped], ['점령한 거점', a.flags, b.flags], ...(stars ? [['★ 우세 시간', ...order.map(t => span(aheadTime(r, t, end)))]] : [])] : undead() ? [['쓰러뜨린 수', battle.mission.kills, b.down], ['쓰러뜨린 보스', battle.mission.tigersDown || 0, '']] : [['쓰러뜨린 병사', a.down, b.down], ['파괴한 차량', a.tanks, b.tanks], ['잃은 분대', a.wiped, b.wiped], ['점령한 거점', a.flags, b.flags], ...(stars ? [['★ 우세 시간', ...order.map(t => span(aheadTime(r, t, end)))]] : []), ...r.rows.map(([name, x, y]) => me ? [name, y, x] : [name, x, y])];
    box.innerHTML = `${top.map(n => `<div class="ace"><canvas aria-hidden="true"></canvas><p><small>${battle.watch ? who[n.team] + ' ' : ''}최고 분대</small><b>${safe(n.name)}${badge(n)}</b><span>${deeds(n)}</span></p></div>`).join('')}
      <table class="versus"><thead><tr><th></th>${order.map(t => `<th scope="col">${chip(t)}${who[t]}</th>`).join('')}</tr></thead><tbody>${rows.map(([name, x, y]) => `<tr><th scope="row">${safe(name)}</th><td>${safe(x)}</td><td>${safe(y)}</td></tr>`).join('')}</tbody></table>
      <div class="flow"><div class="views" role="group" aria-label="그래프">${view === 1 ? '<button type="button" data-v="1">점수 흐름</button>' : ''}<button type="button" data-v="3">병력 흐름</button></div><p class="read" aria-live="off"></p><svg tabindex="0" role="img"></svg><p class="turn"></p></div>
      <div class="roll"></div>${foe ? `<p class="foe">적 최고 분대는 ${safe(foe.name)}${badge(foe)}입니다. ${deeds(foe)}</p>` : ''}`;
    box.querySelectorAll('.ace canvas').forEach((c, k) => portrait(c, top[k]));
    box.hidden = false; page.classList.add('reported');
    roll(); drawFlow(); page.scrollTop = panel.scrollTop = 0;
  }
  function close() { box.hidden = true; box.innerHTML = ''; shown = null; page.classList.remove('reported'); }

  function roll() { // every squad and what it did
    const { r, both } = shown, all = Object.values(r.squads).filter(n => both || n.team === me).sort((a, b) => b.worth - a.worth), list = whole ? all : all.slice(0, REPORT.list);
    const stray = r.sides[me].stray + r.sides[me].strayTanks + (both ? r.sides[1 - me].stray + r.sides[1 - me].strayTanks : 0);
    box.querySelector('.roll').innerHTML = `<table><thead><tr><th scope="col">${atSea() ? '배' : '분대'}</th><th scope="col">처치</th><th scope="col">${atSea() ? '격침' : '차량'}</th><th scope="col">점령</th><th scope="col">손실</th></tr></thead><tbody>${list.map(n => `<tr><th scope="row">${both ? chip(n.team) : ''}${safe(n.name)}${badge(n)}${n.gone ? ' <small>전멸</small>' : ''}</th><td>${n.down}</td><td>${n.tanks}</td><td>${n.flags}</td><td>${n.lost}</td></tr>`).join('')}</tbody></table>${stray ? `<p>폭격이나 함정으로 쓰러뜨린 적이 따로 ${stray}명 있습니다. 분대 기록에는 포함되지 않습니다.</p>` : ''}${all.length > REPORT.list ? `<button type="button" class="more" aria-expanded="${whole}">${whole ? '접기' : `분대 ${all.length}개 모두 보기`}</button>` : ''}`;
  }

  /* ---------- the curves ---------- */
  function drawFlow() {
    const { r, end, who } = shown, svg = box.querySelector('.flow svg'), W = Math.max(260, Math.round(box.clientWidth)), stars = view === 1 ? POINTS.map((p, k) => [p.name, r.stars[k]]).filter(q => q[1]) : [];
    const L = stars.length ? Math.max(...stars.map(q => q[0].length)) * 12 + 14 : 34, R = 8, T = 8, H = 118, base = T + H, last = Math.max(end, 1);
    const peak = Math.max(1, ...r.flow.map(f => Math.max(f[view], f[view + 1]))), unit = view === 1 ? 50 : 5, most = Math.ceil(peak / unit / 2) * unit * 2;
    const X = t => L + t / last * (W - L - R), Y = v => base - v / most * H, foot = base + stars.length * 16 + (stars.length ? 6 : 0);
    const gap = [30, 60, 120, 180, 300, 600].find(g => last / g <= (W < 420 ? 5 : 8)) || 900;
    let out = '';
    for (const v of [0, most / 2, most]) out += `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" class="${v ? 'grid' : 'axis'}"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`;
    for (let t = 0; t <= last; t += gap) out += `<text x="${X(t)}" y="${foot + 16}" text-anchor="middle">${t % 60 ? `${t}초` : t ? `${t / 60}분` : '0'}</text>`;
    for (const t of [1, 0]) out += `<polyline fill="none" stroke="${REPORT.color[t]}" stroke-width="2" stroke-linejoin="round" points="${r.flow.map(f => `${X(f[0]).toFixed(1)},${Y(f[view + t]).toFixed(1)}`).join(' ')}"/>`;
    stars.forEach(([name, list], k) => { // who held each star, on the same clock as the score
      const y = base + 10 + k * 16;
      out += `<text x="${L - 6}" y="${y + 9}" text-anchor="end">★ ${safe(name)}</text><rect x="${L}" y="${y}" width="${W - L - R}" height="10" class="none"/>`;
      list.forEach(([from, owner], n) => { const to = list[n + 1]?.[0] ?? end; if (owner < 2 && to > from) out += `<rect x="${X(from).toFixed(1)}" y="${y}" width="${Math.max(1, X(to) - X(from) - 1).toFixed(1)}" height="10" fill="${REPORT.color[owner]}"/>`; });
    });
    out += `<g class="cross" visibility="hidden"><line y1="${T}" y2="${foot}"/>${[0, 1].map(t => `<circle r="4" fill="${REPORT.color[t]}"/>`).join('')}</g>`;
    svg.setAttribute('viewBox', `0 0 ${W} ${foot + 22}`); svg.setAttribute('height', foot + 22);
    svg.innerHTML = out;
    svg.setAttribute('aria-label', `${view === 1 ? '점수' : '병력'} 흐름. 좌우 화살표 키로 시점을 옮깁니다`);
    shown.X = X; shown.Y = Y;
    for (const b of box.querySelectorAll('.views button')) b.setAttribute('aria-pressed', +b.dataset.v === view);
    box.querySelector('.turn').textContent = view === 1 ? turningPoint(r, who) : '';
    point(-1);
  }
  function turningPoint(r, who) { // when the winner took the lead for good
    const w = battle.over === 'won' ? 0 : 1, ahead = f => f[1 + w] > f[2 - w];
    if (!r.flow.length || !ahead(r.flow.at(-1))) return '';
    let k = r.flow.length - 1;
    while (k > 0 && ahead(r.flow[k - 1])) k--;
    const behind = r.flow.slice(0, k).some(f => f[1 + w] < f[2 - w]);
    return behind ? `${who[w]}이 ${span(r.flow[k][0])}에 역전해 끝까지 앞섰습니다.` : `${who[w]}이 ${span(r.flow[k][0])}부터 끝까지 앞섰습니다.`;
  }
  function point(k) { // the line above the curves names both sides and tells their values, at the end or where the reader points
    const { r, who, X, Y } = shown, f = r.flow[k < 0 ? r.flow.length - 1 : k], cross = box.querySelector('.cross');
    spot = k;
    if (!f) return;
    box.querySelector('.read').innerHTML = [me, 1 - me].map(t => `<span>${chip(t)}${who[t]} <b>${Math.ceil(f[view + t])}</b></span>`).join('') + `<span class="when">${k < 0 ? '끝날 때' : span(f[0])}</span>`;
    cross.setAttribute('visibility', k < 0 ? 'hidden' : 'visible');
    const line = cross.querySelector('line'); line.setAttribute('x1', X(f[0])); line.setAttribute('x2', X(f[0]));
    cross.querySelectorAll('circle').forEach((c, t) => { c.setAttribute('cx', X(f[0])); c.setAttribute('cy', Y(f[view + t])); });
  }
  const aim = e => { // the point of the curve closest to the pointer
    const svg = e.target.closest?.('svg[tabindex]');
    if (!shown || !svg) return;
    const at = svg.getBoundingClientRect(), x = (e.clientX - at.left) * svg.viewBox.baseVal.width / at.width, flow = shown.r.flow;
    let k = 0;
    flow.forEach((f, n) => { if (Math.abs(shown.X(f[0]) - x) < Math.abs(shown.X(flow[k][0]) - x)) k = n; });
    if (k !== spot) point(k);
  };
  box.addEventListener('pointerdown', aim); box.addEventListener('pointermove', aim);
  box.addEventListener('pointerout', e => { if (shown && e.pointerType === 'mouse' && e.target.closest('svg[tabindex]') && !e.relatedTarget?.closest?.('svg[tabindex]')) point(-1); });
  box.addEventListener('keydown', e => {
    const d = { ArrowLeft: -1, ArrowRight: 1 }[e.code];
    if (!shown || !d || !e.target.matches('svg')) return;
    e.preventDefault(); e.stopPropagation(); // not the camera
    point(clamp((spot < 0 ? shown.r.flow.length - 1 : spot) + d, 0, shown.r.flow.length - 1));
  });
  box.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.v) { view = +b.dataset.v; drawFlow(); } else { whole = !whole; roll(); box.querySelector('.more').focus({ preventScroll: true }); }
  });
  let wide = 0;
  new ResizeObserver(() => { if (shown && box.clientWidth !== wide) { wide = box.clientWidth; drawFlow(); } }).observe(box);
  // every result screen, of whatever mode, is #panel appearing over a finished battle; the first lesson has its own words
  new MutationObserver(() => { if (panel.hidden || !battle.over || battle.lesson) { if (shown) close(); } else if (!shown) open(); }).observe(panel, { attributes: true, attributeFilter: ['hidden'] });
}
