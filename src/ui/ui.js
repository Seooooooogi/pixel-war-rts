// The pages of the panel (start menu, choosing a battle, pause, result, help, settings), the icons, and the livelier parts of the battle screen.
// The panel keeps its old switches: other scripts open it with $('panel').hidden and tell a paused match from the start by $('levels').hidden.
// This file only reads those switches and shows the page that fits. How it looks is in ui.css.
'use strict';

/* ---------- icons: 12 x 12 pixels, coloured by the text around them ---------- */
const ICONS = {
  menu: '............|............|.##########.|.##########.|............|.##########.|.##########.|............|.##########.|.##########.|............|............',
  pause: '............|..###..###..|..###..###..|..###..###..|..###..###..|..###..###..|..###..###..|..###..###..|..###..###..|..###..###..|..###..###..|............',
  play: '............|..##........|..####......|..######....|..########..|..#########.|..#########.|..########..|..######....|..####......|..##........|............',
  sound: '............|.....#......|....##...#..|...###....#.|.#####..#.#.|.#####..#.#.|.#####..#.#.|.#####..#.#.|...###....#.|....##...#..|.....#......|............',
  mute: '............|.....#......|....##......|...###.#..#.|.#####.#..#.|.#####..##..|.#####..##..|.#####.#..#.|...###.#..#.|....##......|.....#......|............',
  left: '............|.....##.....|....##......|...##.......|..##########|.###########|.###########|..##########|...##.......|....##......|.....##.....|............',
  back: '............|...#........|..##........|.########...|##########..|.##########.|..##....###.|...#.....##.|.........##.|..#######...|..######....|............',
  book: '............|.####..####.|.#####.####.|.#...##...#.|.#.#.##.#.#.|.#...##...#.|.#.#.##.#.#.|.#...##...#.|.#####.####.|.####..####.|............|............',
  flag: '..#.........|..#######...|..#########.|..##########|..#########.|..#######...|..#.........|..#.........|..#.........|..#.........|.###........|............',
  swords: '#..........#|##........##|.##......##.|..##....##..|...##..##...|....####....|.....##.....|.#..####..#.|..###..###..|..##....##..|.#.#....#.#.|#..........#',
  duo: '............|..##....##..|.####..####.|.####..####.|..##....##..|............|.####..####.|############|############|############|##.####.####|............',
  eye: '............|............|...######...|.##......##.|##...##...##|#...####...#|#...####...#|##...##...##|.##......##.|...######...|............|............',
  man: '....####....|....####....|....####....|.....##.....|..########..|.##########.|.##.####.##.|.##.####.##.|....####....|....#..#....|...##..##...|...##..##...',
  fuel: '............|...####.....|...#..####..|..########..|..#......#..|..#.####.#..|..#.####.#..|..#.####.#..|..#......#..|..########..|..########..|............',
  helmet: '............|............|....####....|..########..|..########..|.##########.|.##########.|.##########.|############|############|............|............',
  make: '............|...###......|...###......|..#####..#..|.#######.#..|.#######.#..|.##.##.#####|....#....#..|...###...#..|...#.#......|..##.##.....|............',
  dig: '..........#.|.........###|........###.|.......##...|......##....|.....##.....|.####.......|.####.......|######......|#####.......|.###........|............',
  unload: '............|.########...|.########...|.##....##...|.##.........|.##..#......|.##.##......|.#########..|.#########..|.##.##......|.....#......|............',
  multi: '............|..##....##..|..##....##..|.####..####.|.####..####.|..##....##..|............|.....##.....|.....##.....|....####....|....####....|............',
  all: '###......###|#..........#|#..##..##..#|...##..##...|..########..|..########..|...##..##...|...##..##...|...##..##...|#..........#|#..........#|###......###',
  air: '.....##.....|.....##.....|.....##.....|....####....|############|############|############|.....##.....|.....##.....|....####....|...######...|.....##.....',
  guns: '............|.........##.|........###.|.......###..|......###...|.....###....|...####.....|.######.....|.#.####.....|.#.#.###....|..#...###...|............',
  smoke: '............|...##.......|..####.###..|.##########.|.##########.|############|############|.##########.|...##..###..|............|..##.##.##..|............',
  scout: '............|.....##.....|.....##.....|.##########.|.##########.|.....##.....|.....##.....|....####....|............|..#..##..#..|...#....#...|....####....',
  bags: '............|............|............|...######...|..########..|..########..|...######...|.#####.####.|############|############|.#####.####.|............',
  wire: '............|..#..#..#...|...##....#..|############|...##..##...|..#..##..#..|..#..##..#..|...##..##...|############|..#....##...|.#....#..#..|............',
  mine: '............|.....##.....|.#...##...#.|..########..|..########..|.##########.|############|############|.##########.|..########..|............|............',
  gear: '............|..........#.|.........##.|#######.###.|###########.|#######.....|..#..##.....|..#...##....|.##....##...|............|.....#......|............',
  auto: '............|............|.........#..|#########...|############|######.##...|##.##..##...|#..##...#...|...##..#.#..|......#...#.|............|............',
  tube: '............|.........#..|........###.|.......####.|......####..|.....###....|....###.....|...###.#....|..###...#...|####........|.##.........|..#.........',
  medal: '.####..####.|.####..####.|..###..###..|...######...|....####....|...######...|..########..|..###..###..|..##....##..|..###..###..|..########..|...######...',
  map: '............|............|.###.##.###.|.#.#.##.#.#.|.#.#.##.#.#.|.#.##..#.##.|.#.#.##.#.#.|.#.#.##.#.#.|.#.#.##.#.#.|.###.##.###.|............|............',
  hill: '............|............|.....##.....|....####....|....#####...|...######...|..########..|..########..|.##########.|############|############|............',
  brush: '..........##|.........###|........###.|.......###..|......###...|...######...|..#####.....|.######.....|.######.....|#######.....|#####.......|............',
  hand: '....##......|....##......|....##......|....####....|....######..|.##.#######.|.##########.|..#########.|..#########.|...#######..|...#######..|............',
  house: '.....##.....|....####....|...######...|..########..|.##########.|############|..########..|..##.##.##..|..##.##.##..|..#####.##..|..#####.##..|............',
  erase: '............|......####..|.....######.|....#######.|...########.|..#.######..|.#...####...|.##...##....|..##..#.....|...###......|############|............',
  redo: '............|........#...|........##..|...########.|..##########|.##########.|.###....##..|.##.....#...|.##.........|...#######..|....######..|............',
  twin: '.....##.....|............|.###.##.###.|####....####|####.##.####|####....####|####.##.####|####....####|####.##.####|.###....###.|.....##.....|............',
  skull: '............|...######...|..########..|.##########.|.##########.|.##..##..##.|.##..##..##.|.####..####.|..########..|...#.##.#...|...#.##.#...|............',
  anchor: '....####....|....#..#....|....####....|.....##.....|..########..|.....##.....|.....##.....|#....##....#|##...##...##|###..##..###|.##########.|...######...',
  torpedo: '............|............|............|............|#..######...|##########..|############|############|##########..|#..######...|............|............',
  bunker: '............|............|............|..########..|.##########.|############|##........##|############|############|############|............|............',
};
const iconUrl = name => { let d = ''; ICONS[name].split('|').forEach((row, y) => { for (const m of row.matchAll(/#+/g)) d += `M${m.index} ${y}h${m[0].length}v1h-${m[0].length}z`; }); return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 12' shape-rendering='crispEdges'><path d='${d}'/></svg>`)}")`; };
document.head.appendChild(document.createElement('style')).textContent = Object.keys(ICONS).map(k => `[data-icon=${k}]{--icon:${iconUrl(k)}}`).join('') + `.man{--icon:${iconUrl('man')}}.fuel{--icon:${iconUrl('fuel')}}#sound{--icon:${iconUrl('mute')}}#sound[aria-pressed=true]{--icon:${iconUrl('sound')}}.halted #halt{--icon:${iconUrl('play')}}`;
for (const [box, key] of [['calls', 'call'], ['digmenu', 'kind'], ['gearmenu', 'kind']]) for (const b of $(box).children) if (ICONS[b.dataset[key]]) b.dataset.icon = b.dataset[key];

/* ---------- pictures of the units, taken from their sprites ---------- */
const unitLooks = {};
function faceOf(type, side = sideOf(me)) { // raise one out of sight to see which uniform it wears
  const key = side + type;
  if (unitLooks[key]) return unitLooks[key];
  const kept = [squads, men, battle, squadId];
  squads = []; men = []; battle = { ...battle, report: undefined, names: {}, side: [side, otherSide(side)] };
  try { const m = addSquad(0, type, '', 0, 0, 0).men[0]; unitLooks[key] = { type, team: 0, look: m.look, vehicle: m.vehicle, flag: flagOf(0) }; } finally { [squads, men, battle, squadId] = kept; }
  return unitLooks[key];
}
function drawFaces(box, types) { box.querySelectorAll('canvas.face').forEach((c, k) => { unitPortrait(c, faceOf(types[k])); c.style.setProperty('--dots', c.width); }); }

/* ---------- the battle screen: called with every refresh of the panels ---------- */
function refreshHud() {
  const width = (id, k) => { const w = Math.round(clamp(k, 0, 1) * 100) + '%', el = $(id); if (el.style.width !== w) el.style.width = w; };
  width('usbar', score[me] / MATCH.score); width('thembar', score[1 - me] / MATCH.score);
  if ($('buys').dataset.side !== sideOf(me)) makePanels(); // another faction: other names, prices and pictures
  const line = queues[me], q = line[0], bar = $('queuebar').firstChild;
  bar.style.width = q ? clamp(1 - q.left / termsOf(me, q.type).time, 0, 1) * 100 + '%' : '0';
  for (const b of $('buys').children) {
    const u = termsOf(me, b.dataset.type), n = line.filter(o => o.type === b.dataset.type).length;
    if (b.dataset.n !== String(n || '')) b.dataset.n = n || '';
    b.querySelector('.man').classList.toggle('lack', stock[me].manpower < u.manpower); b.querySelector('.fuel')?.classList.toggle('lack', stock[me].fuel < u.fuel);
  }
}

/* ---------- pages ---------- */
let stepMenu;
const pages = (() => {
  const panel = $('panel'), page = panel.querySelector('section'), modes = [...$('mode').querySelectorAll('label')], NAMES = { help: '조작법', settings: '설정', records: '전적과 업적', lessons: '안내 판', forge: '내 지도' };
  const modeNow = () => $('mode').querySelector(':checked');
  let now = 'home', from = 'home';

  function show(to, focus = true) {
    if (to in NAMES && !(now in NAMES)) from = now; // pages beside the way: they lead back to where they were opened
    now = to; panel.dataset.page = to;
    for (const el of panel.querySelectorAll('[data-on]')) el.classList.toggle('off', !el.dataset.on.split(' ').includes(to));
    const base = to in NAMES ? from : to, menu = !panel.hidden && (base === 'home' || base === 'setup');
    if (menu !== document.body.classList.contains('atmenu')) { document.body.classList.toggle('atmenu', menu); fit(); hold(); }
    $('pagename').textContent = NAMES[to] || modeNow().parentNode.textContent.trim();
    sort(); if (to === 'home') progress();
    page.scrollTop = panel.scrollTop = 0;
    if (focus && !panel.hidden) ({ home: $('resume').hidden ? $('menu').querySelector('button:not([hidden])') : $('resume'), setup: $('go'), pause: $('go'), result: $('next').hidden ? $('go') : $('next') }[to] || $('prev')).focus({ preventScroll: true });
  }
  function sort() { const mode = modeNow().value; for (const el of page.querySelectorAll('[data-mode]')) el.classList.toggle('off', !el.dataset.mode.split(' ').includes(mode)); }
  function fitting() { return battle.over ? 'result' : $('levels').hidden ? 'pause' : 'home'; } // the page that the old switches ask for
  function changed() { if (panel.hidden) show(now, false); else show(fitting()); }
  new MutationObserver(changed).observe(panel, { attributes: true, attributeFilter: ['hidden'] });
  new MutationObserver(() => { if (!panel.hidden) changed(); }).observe($('levels'), { attributes: true, attributeFilter: ['hidden'] });

  // the start menu: one entry for every way to play, in the order of #mode
  const menu = $('menu');
  for (const label of modes) {
    const b = document.createElement('button'), input = label.querySelector('input');
    b.type = 'button'; b.dataset.icon = label.dataset.icon || 'flag'; b.dataset.value = input.value;
    b.innerHTML = '<b></b><span></span>'; b.firstChild.textContent = label.textContent.trim(); b.lastChild.textContent = label.dataset.about || '';
    b.addEventListener('click', () => { if (!input.checked) { input.checked = true; input.dispatchEvent(new Event('change', { bubbles: true })); } show('setup'); });
    menu.insertBefore(b, $('learn'));
  }
  for (const b of page.querySelectorAll('button[id$=open]')) { b.dataset.icon ||= 'book'; menu.insertBefore(b, menu.querySelector('[data-value]')); } // a way to play with a screen of its own, such as the story, comes first
  function progress() { // how far the stages have come
    const b = menu.querySelector('[data-value=stages] span'), all = [...$('stagelist').querySelectorAll('.stage i')], done = all.filter(i => i.textContent.startsWith('완료')).length;
    if (b && done) b.textContent = `${all.length}개 가운데 ${done}개 완료`;
  }
  $('mode').addEventListener('change', sort);

  // help: a tab for every part
  const parts = [...$('more').querySelectorAll('[data-tab]')], tabs = $('tabs');
  const turn = name => { for (const p of parts) p.classList.toggle('off', p.dataset.tab !== name); for (const b of tabs.children) b.setAttribute('aria-pressed', b.textContent === name); page.scrollTop = 0; };
  for (const name of new Set(parts.map(p => p.dataset.tab))) { const b = document.createElement('button'); b.type = 'button'; b.textContent = name; b.addEventListener('click', () => turn(name)); tabs.append(b); }
  turn(parts[0].dataset.tab);

  for (const b of page.querySelectorAll('[data-go]')) b.addEventListener('click', () => show(b.dataset.go));
  const back = () => show(now === 'setup' || now === 'forge' ? 'home' : from);
  $('prev').addEventListener('click', back);
  $('tohome').addEventListener('click', () => { matchSave.toStart(); show('home'); });
  addEventListener('keydown', e => { // Esc goes one page back, and from the pause back into the match
    if (e.code !== 'Escape' || panel.hidden || e.repeat || !(now in NAMES || now === 'setup' || now === 'pause')) return;
    e.stopImmediatePropagation(); e.preventDefault();
    if (now !== 'pause') back(); else if (!$('sure').hidden) $('stay').click(); else $('go').click();
  }, true);

  // behind the menu the view wanders slowly over the battlefield
  let turned = Math.PI;
  stepMenu = dt => {
    if (STILL || battle.demo || panel.hidden || now === 'pause' || !document.body.classList.contains('atmenu') || $('go').disabled) return;
    turned += dt * .035;
    const p = project(Math.cos(turned) * 15, Math.sin(turned) * 15, 0); cam.x = p.sx; cam.y = p.sy; hold();
  };
  new ResizeObserver(() => { if (phone.matches && document.body.classList.contains('atmenu')) { fit(); hold(); } }).observe(page); // see fit(): the menu's height says how much ground is seen
  addEventListener('battlefieldready', () => show('home', false));
  addEventListener('mapchosen', () => { if (now === 'home') progress(); });
  return { show, now: () => now };
})();
