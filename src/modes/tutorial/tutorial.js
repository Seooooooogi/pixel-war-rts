// The lessons: short, guided matches. This file holds what runs them and the first one, on the village map with one rifle squad:
// move, take a flag, use cover, go into a house, take a star and hold it until the enemy's score is gone. The others are in lessons.js.
// A lesson is an ordinary match with the computer player switched off; the few enemies are sent from here. battle.lesson is true in all of them.
//   a course   { key, name, icon, about, unit: what the player commands, ground(): its battlefield, side(): the player's faction, teaches: 'calls', 'dig', 'groups' or 'late' for what other lessons lock,
//                begin(): sets the scene and returns the squad to look at, keep(dt, last): every frame, again(): help when every squad is lost, end: { title, story }, steps }
//   a step     { title, text, at(): where the yellow sign stands, begin(), each(dt), now(): the line that keeps changing, done(): when to go on, tap(): the button to press now, free: needs no chosen squad }
'use strict';
let stepLesson, drawLesson; // called from frame() and draw() in main.js
let teachCourse; // teachCourse(one of COURSES)
let teaching = false; // true from the start of a lesson until its result has been shown
const COURSES = []; // in the order of the list on the start menu
let lessonKit; // what lessons.js builds with
{
  const FOE_SCORE = 10, HOUSE = [-8, -8.8], WALL = [-4.4, -5.8], OVER = [11, -7.6];
  const mouse = t => `<span class="mouse">${t}</span>`, finger = t => `<span class="finger">${t}</span>`;
  const plaza = () => POINTS[2], bridge = () => POINTS[5], house = () => buildingAt(...HOUSE);
  const near = (x, y, r) => mine().some(s => Math.hypot(s.x - x, s.y - y) < r);
  const foes = () => squads.filter(s => s.team === 1 && s.men.length && s.state !== 'retreat');
  const flagged = p => p.owner === 0 ? 100 : p.by === 0 ? Math.floor(p.hold * 100) : 0;
  const safe = s => s.state === 'hold' && s.men.filter(m => coverFrom(m.x, m.y, ...OVER) >= 2).length >= s.men.length * .6;
  const LESSONS = [
    { title: '분대 움직이기', at: () => ({ x: -12.6, y: -1.8 }),
      text: mouse('<b>왼쪽 클릭</b>으로 분대를 고른 뒤, 노란 표시가 있는 곳을 <b>오른쪽 클릭</b>하세요.') + finger('분대를 <b>손가락으로 끌어</b> 노란 표시에 놓으세요. 빈 땅을 끌면 화면이 움직입니다.'),
      done: () => near(-12.6, -1.8, 3) },
    { title: '깃발 점령하기', at: () => ({ x: plaza().x, y: plaza().y, high: 5.6 }),
      text: `깃발 주변의 원 안으로 분대를 ${mouse('보내고')}${finger('끌어 놓고')} 점령될 때까지 기다리세요. 거점을 점령하면 병력을 뽑을 인력이나 연료가 들어옵니다.`,
      now: () => flagged(plaza()) && `점령 ${flagged(plaza())}%`, done: () => plaza().owner === 0 },
    { title: '엄폐하기', at: () => ({ x: WALL[0], y: WALL[1] }), begin: () => enemy(...OVER, 3),
      text: `개울 건너에 적이 보입니다. 분대를 돌담 뒤로 ${mouse('보내세요')}${finger('끌어 놓으세요')}. 병사가 설 자리에 뜨는 마름모가 <span class="key" style="background:#60ce5c"></span>초록이면 강한 엄폐입니다.`,
      done: () => !foes().length || mine().some(s => safe(s) && Math.hypot(s.x - WALL[0], s.y - WALL[1]) < 5) },
    { title: '엄폐한 채 싸우기', free: true, at: () => foes()[0] && { x: foes()[0].x, y: foes()[0].y, high: 6, bare: true },
      text: `적이 다가옵니다. 담이 총알을 막아 주니 자리를 지키세요. 가까운 적은 분대가 알아서 쏩니다. ${mouse('적을 오른쪽 클릭하면')}${finger('분대를 적에게 끌어 놓으면')} 그 적을 쫓아가 공격합니다.`,
      each: () => foes().forEach(chase), done: () => !foes().length },
    { title: '건물에 들어가기', at: () => house() && ({ ...middle(house()), high: house().height, house: house() }),
      text: `${mouse('분대를 고르고 표시된 집을 <b>오른쪽 클릭</b>하세요.')}${finger('분대를 표시된 <b>집 위에 끌어 놓으세요.</b>')} 창문에서 쏘는 분대는 돌담 뒤보다 안전하고 더 멀리 봅니다.`,
      now: () => mine().some(s => s.enter) && '집으로 가는 중', done: () => !house() || mine().some(s => s.inside) },
    { title: '★ 깃발 차지하기', at: () => ({ x: bridge().x, y: bridge().y, high: 8.6 }),
      text: `이기려면 <b>★ 깃발</b>이 필요합니다. ${mouse('분대를 다리 위의 ★으로 보내')}${finger('분대나 아래 카드를 다리 위의 ★으로 끌어 놓아')} 점령하세요. 건물 안에서는 점령할 수 없고, 이동 명령을 내리면 밖으로 나옵니다.`,
      now: () => flagged(bridge()) && `★ 점령 ${flagged(bridge())}%`, done: () => bridge().owner === 0 },
    { title: '★을 지켜 이기기', at: () => ({ x: bridge().x, y: bridge().y, high: 8.6 }), begin: () => { raid = 5; },
      text: '★을 적보다 많이 차지하고 있으면 <b>적 점수가 줄어듭니다.</b> 0이 되면 승리입니다. 적이 빼앗으러 오니 ★ 옆을 지키세요.',
      now: () => bridge().owner === 0 ? `적 점수 ${Math.ceil(score[1])}` : '★을 되찾으세요',
      each: dt => { if (raid > 0 && (raid -= dt) <= 0) { enemy(20.5, -.6, 3); say('적이 ★을 빼앗으러 옵니다'); } for (const s of foes()) if (s.state === 'hold' && !s.target) near(s.x, s.y, 16) ? chase(s) : sendTo(s, bridge().x + 1.5, bridge().y, Math.PI); },
      done: () => false }, // the match itself ends this one
  ];
  let at = 0, raid = 0, beat = 0, wait = 0, pan = null, course = null, pointed = [];
  const steps = () => course.steps;
  const first = { title: $('title').textContent, story: $('story').textContent };

  function enemy(x, y, count) { // a few riflemen who shoot badly
    const s = addSquad(1, 'rifle', '소총 분대', x, y, Math.PI);
    while (s.men.length > count) men.splice(men.indexOf(s.men.pop()), 1);
    s.size = count; s.seenAt = battle.time;
    return s;
  }
  function chase(s) {
    if (s.men.length < 2) { orderRetreat(s); return; }
    const prey = mine().sort((a, b) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y))[0];
    if (!prey || s.target) return;
    prey.seenAt = battle.time; orderAttack(s, prey);
  }
  function noFlags() { // the enemy takes no flags in a lesson
    for (const p of POINTS) if (p.kind !== 'base' && p.owner !== 0 && p.by === 1) { p.owner = p.by = NONE; p.hold = 0; }
  }
  function show(n) {
    at = n; wait = 0;
    const l = steps()[n];
    $('lessonstep').textContent = `${n + 1}/${steps().length}`; $('lessontitle').textContent = typeof l.title === 'function' ? l.title() : l.title; $('lessontext').innerHTML = typeof l.text === 'function' ? l.text() : l.text; $('lessonnow').textContent = '';
    if (l.begin) l.begin();
    tidy(); look();
  }
  function point(list) { // the buttons to press now have a yellow frame
    for (const b of pointed) if (!list.includes(b)) b.classList.remove('lessonpoint');
    for (const b of list) b.classList.add('lessonpoint');
    pointed = list;
  }
  const tidy = () => document.documentElement.style.setProperty('--lesson', $('lesson').offsetHeight + 'px'); // short messages appear below the card
  function look() { // bring the squad and the sign into view together
    const t = steps()[at].at?.(), s = t && mine().sort((a, b) => Math.hypot(a.x - t.x, a.y - t.y) - Math.hypot(b.x - t.x, b.y - t.y))[0];
    if (!s) return;
    const [ax, ay] = badgeAt(s), a = { sx: ax, sy: ay }, b = project(t.x, t.y, 0);
    const card = $('lesson'), wide = phone.matches && VW > VH; // on a phone the card covers much of the ground: use the part beside or below it
    const aside = wide && Math.min(a.sx, b.sx) < card.offsetWidth / scale + 24; // at the left end of the map the view cannot move out from under the card, so the card goes to the right
    document.body.classList.toggle('lessonaside', aside);
    pan = { x: (a.sx + b.sx) / 2 - (wide ? (aside ? -1 : 1) * card.offsetWidth / 2 / scale : 0), y: (a.sy + b.sy) / 2 - (phone.matches && !wide ? card.offsetHeight / 2 / scale : 0), left: 1 };
    if (!phone.matches) return; // when the two are too far apart for a small screen the sign wins: the squad can be sent from its card too
    const top = (wide ? 0 : card.getBoundingClientRect().bottom - canvas.getBoundingClientRect().top) / scale + 24;
    pan.y = clamp(pan.y, b.sy - VH / 2 + 72 / scale, Math.max(b.sy - VH / 2 + 72 / scale, b.sy + VH / 2 - top));
    if (!wide) pan.x = clamp(pan.x, b.sx - VW / 2 + 24, b.sx + VW / 2 - 24);
  }
  COURSES.push({ key: 'first', name: '기본 전투', icon: 'flag', about: '분대 하나로 이동, 점령, 엄폐, 승리까지', unit: '분대', ground: () => MAPS[0], side: () => 'allies', steps: LESSONS,
    begin() {
      score[1] = FOE_SCORE;
      const s = raise(0, 'rifle'); // back at the headquarters, a short walk from the first sign
      for (const m of s.men) m.x -= 6;
      s.x -= 6; s.dest = [s.x, s.y];
      return s;
    },
    keep(dt, last) { if (!last) { score[1] = FOE_SCORE; noFlags(); } }, // a star taken early does not end the lesson
    end: { title: '승리. 이제 실제 전투입니다', story: '★을 적보다 많이 지켜 적 점수를 0으로 만들었습니다. 실제 전투에서도 똑같이 하면 이깁니다. 점수는 양쪽 모두 300점이고 ★은 세 곳입니다. 적 본부를 점령하면 점수와 상관없이 바로 이기고, 아군 본부를 빼앗기면 바로 집니다. 모은 인력과 연료로 병력을 더 뽑고, 병사가 많이 쓰러진 분대는 후퇴시켜 본부에서 보충하세요.' } });
  lessonKit = { mouse, finger, near, foes, flagged, enemy, noFlags, look };
  function begin(c) {
    if ($('go').disabled) return; // a battlefield is still being drawn
    const ground = c.ground();
    if (chart !== ground) { // each lesson is written for one battlefield
      addEventListener('mapchosen', () => setTimeout(() => begin(c)), { once: true });
      const input = document.querySelectorAll('#maps input')[MAPS.indexOf(ground)];
      if (input) { input.checked = true; input.dispatchEvent(new Event('change', { bubbles: true })); } else chooseMap(ground);
      return;
    }
    course = c;
    beginSides(c.side?.() || 'allies'); newBattle(0); before.clear(); picked.clear(); drop(); fresh = false; lead = warned = 0;
    battle.lesson = true; battle.teaches = c.teaches; battle.level = 0; robots[1] = false; squads = []; men = []; battle.names = {}; battle.aim = [1.15, .3];
    const s = c.begin();
    applySky({ night: false, fall: 'clear' }); resetFog();
    $('levels').hidden = true; $('panel').hidden = true; $('learn').blur(); running = true; teaching = true;
    document.body.classList.add('teaching'); if (c.teaches) document.body.classList.add('teach' + c.teaches);
    focusOn(s); show(0);
    requestAnimationFrame(() => { if (teaching) { tidy(); look(); } }); // the card has a size only once the menu is gone
  }
  teachCourse = begin;
  function end() { teaching = false; robots[1] = true; point([]); document.body.classList.remove('teaching', 'teachcalls', 'teachdig', 'teachgroups', 'teachlate', 'lessonaside'); }
  function quit() {
    end(); running = false; if (halted) setHalted(false);
    drop(); aimStrike(false); stopPlacing(); openDig(false); picked.clear(); newBattle(); fresh = true;
    $('title').textContent = first.title; $('story').textContent = first.story;
    $('goal').hidden = false; $('more').open = false; $('levels').hidden = false; $('panel').hidden = false;
    campaign.rest();
  }
  stepLesson = dt => { // called every frame
    if (!teaching) return;
    if (battle.over) {
      if ($('panel').hidden) return; // refreshPanels() opens the result first
      end();
      $('title').textContent = course.end.title;
      $('story').textContent = typeof course.end.story === 'function' ? course.end.story() : course.end.story;
      campaign.rest(); $('lessonmore').hidden = false;
      return;
    }
    if (pan) {
      if (act || down.size) pan = null;
      else { const k = Math.min(1, dt * 5); cam.x += (pan.x - cam.x) * k; cam.y += (pan.y - cam.y) * k; hold(); if ((pan.left -= dt) < 0) pan = null; }
    }
    if (!running || halted) return;
    const l = steps()[at], last = at === steps().length - 1;
    score[0] = MATCH.score; // no lesson can be lost
    course.keep(dt, last);
    for (const s of squads) if (s.team && atBase(s) && s.state === 'hold') { men = men.filter(m => m.squad !== s); s.men = []; } // fled for good
    if (l.each) l.each(dt);
    if ((beat -= dt) > 0) return;
    beat = .2;
    if (!mine().length && !queues[0].length) { if (course.again) course.again(); else { raise(0, 'rifle'); say('본부에 새 분대가 왔습니다'); } look(); }
    const idle = !chosen().length && !document.body.classList.contains('touch') && !(l.now && l.now());
    const text = idle && !l.free ? `먼저 ${josa(course.unit, '을', '를')} 왼쪽 클릭으로 고르세요` : l.now && l.now() || '';
    if ($('lessonnow').textContent !== text) $('lessonnow').textContent = text;
    tidy();
    point(wait || !l.tap ? [] : [].concat(l.tap() || []));
    if (wait) { if ((wait -= .2) <= 0) { if (last) battle.over = 'won'; else show(at + 1); } } // a moment to see what was achieved
    else if (l.done()) { wait = 1; hear('taken'); $('lessonnow').textContent = ''; }
  };
  drawLesson = (left, top) => { // a bouncing arrow, a ring on the ground, and a pointer at the edge when the place is out of sight
    if (!teaching || battle.over || wait) return;
    const t = steps()[at].at?.();
    if (!t) return;
    const p = project(t.x, t.y, t.high || 0), hop = STILL ? 0 : Math.round(Math.abs(Math.sin(clock * 4)) * 5), sx = Math.round(p.sx) - left, sy = Math.round(p.sy) - top - 5 - hop, m = 16;
    if (t.house) ringHouse(t.house, YELLOW, left, top);
    else if (!t.high) for (let a = 0; a < 6.283; a += .05) groundDot(t.x + Math.cos(a) * 1.8, t.y + Math.sin(a) * 1.8, YELLOW, left, top);
    if (sx > 4 && sy > 14 && sx < VW - 4 && sy < VH) arrow(sx, sy, 0, 1);
    else { const cx = clamp(sx, m, VW - m), cy = clamp(sy, m, VH - m), d = Math.hypot(sx - VW / 2, sy - VH / 2) || 1; arrow(cx, cy, (sx - VW / 2) / d, (sy - VH / 2) / d); }
  };
  function arrow(x, y, ux, uy) { // its tip at x, y, pointing along u
    for (const [grow, color] of [[1.6, INK], [0, YELLOW]]) for (let j = -18; j <= 18; j++) for (let i = -18; i <= 18; i++) {
      const back = -(i * ux + j * uy), side = Math.abs(i * uy - j * ux);
      if (back > -grow && back < 14 + grow && side < (back < 8 + grow ? Math.min(back, 8) * .95 + grow : 2.6 + grow)) flat(x + i, y + j, 1, 1, color);
    }
  }
  $('learn').addEventListener('click', () => pages.show('lessons')); // ui.js; the list is filled by lessons.js
  $('lessonquit').addEventListener('click', quit);
}
