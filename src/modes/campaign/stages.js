// The campaign: battles on the first three maps with a mission after each, then a mission on each newer map, every one harder than the last, with the progress kept in this browser.
// A stage only multiplies what newBattle() has set for the chosen level, so the levels themselves are balanced in match.js alone.
'use strict';
// map: index in MAPS, or the name of a map in HOUSES (maps-house.js) that only this stage has. mission: a name in MISSIONS (missions.js); without one it is an ordinary battle.
// aim, pay: times the enemy's own. id is what is saved; do not change it. The first entry for a map has to be its battle.
const STAGES = [
  { id: 'village', map: 0, aim: .92, pay: .85, brief: '적의 보급이 적고 사격이 서툽니다. 다리와 두 여울을 지키세요.' },
  { id: 'bridge', map: 0, mission: 'bridge', aim: 1.02, pay: .95, hard: [1.1, 1.25], brief: '적 기관총이 다리를 겨누고 있습니다. 정면을 피하거나 박격포로 먼저 누르세요.' },
  { id: 'town', map: 1, aim: 1, pay: 1, brief: '적이 제 실력으로 싸웁니다. 건물을 먼저 차지하세요.' },
  { id: 'convoy', map: 1, mission: 'convoy', aim: .88, pay: .55, hard: [1.1, 1.35], brief: '한 분대는 전차 곁에 남기고, 나머지는 앞서 가서 대전차포와 로켓조를 치우세요.' },
  { id: 'winter', map: 2, aim: 1, pay: 1, brief: '숨을 곳이 적으니 가운데 섬을 먼저 차지하세요.' },
  { id: 'hold', map: 2, mission: 'hold', aim: 1, pay: .69, brief: '바위 뒤에 기관총을 두고, 전차가 오기 전에 대전차포나 로켓조를 준비하세요.' },
  { id: 'raid', map: 3, mission: 'raid', aim: .92, pay: .75, hard: [1.1, 1.35], brief: '점선이 꺾이는 오아시스 옆이 막기 좋은 길목입니다. 로켓조를 길가에 숨겨 두세요.' },
  { id: 'rescue', map: 4, mission: 'rescue', aim: 1.04, pay: .92, hard: [1.06, 1.2], brief: '높은 산울타리는 총알과 시야를 막습니다. 전차로 울타리를 뚫으면 지름길이 생깁니다.' },
  { id: 'sabotage', map: 5, mission: 'sabotage', aim: .98, pay: .89, hard: [1.08, 1.2], brief: '운하는 다리로만 건널 수 있습니다. 한쪽에서 적을 붙잡고 다른 쪽 창고를 노리세요.' },
  { id: 'breach', map: 6, mission: 'breach', aim: .87, pay: .64, hard: [1.05, 1.1], brief: '참호 속 적은 총으로 잘 맞지 않습니다. 박격포와 포격으로 누르고 돌격병을 뛰어들게 하세요.' },
  { id: 'armour', map: 7, mission: 'armour', aim: .88, pay: .6, hard: [1.08, 1.2], brief: '이 벌판에서는 차량이 싸고 연료가 넉넉합니다. 전차를 두세 대씩 묶어 움직이세요.' },
  { id: 'hostages', map: 8, mission: 'hostages', aim: .95, pay: .85, hard: [.95, .85], brief: '방 옆 복도에서 벽에 폭약을 붙이세요. 터지는 순간 방 안의 적이 제압되고, 인질은 다치지 않습니다.' },
  { id: 'sweep', map: 'sweep', mission: 'sweep', aim: 1, pay: 1, brief: '문마다 기관총이 기다립니다. 한 분대가 문을 겨누는 동안 다른 분대가 옆 벽을 뚫고 들어가세요.' },
  { id: 'jump', map: 10, mission: 'jump', aim: .85, pay: .8, hard: [1.05, 1.06], brief: '내리자마자 흩어진 적부터 치고 대공포로 가세요. 본부의 분대는 다리 쪽에서 적의 눈을 끌어 주세요.' },
];
const stageMap = s => HOUSES[s.map] || MAPS[s.map];
const campaign = (() => {
  const LEVELS = ['쉬움', '보통', '어려움', '매우 어려움'], KEY = 'pixelwar-stages', maps = $('maps'), list = $('stagelist'), go = $('go'), next = $('next');
  // done: for each cleared stage, the hardest level it was won on and the shortest time on that level
  const saved = { mode: 'stages', level: 1, done: {} };
  try {
    const v = JSON.parse(localStorage.getItem(KEY));
    if (v) {
      if (['free', 'conquest', 'watch', 'story', 'survival', 'zombie', 'naval'].includes(v.mode)) saved.mode = v.mode;
      if ([0, 1, 2, 3].includes(v.level)) saved.level = v.level;
      for (const { id } of STAGES) { const d = v.done?.[id]; if (d && [0, 1, 2, 3].includes(d.level) && d.time > 0) saved.done[id] = { level: d.level, time: d.time }; }
    }
  } catch { /* private window or damaged: start from the beginning */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch { /* not kept */ } };
  const on = () => saved.mode === 'stages', alone = () => saved.mode === 'survival', duel = () => saved.mode === 'online' && DUEL_KINDS[duelKind()], naval = () => saved.mode === 'naval' || duel() === DUEL_KINDS.naval, grave = () => saved.mode === 'zombie' || duel() === DUEL_KINDS.zombie, // grave: zombie.js, on a map of its own
     furthest = () => STAGES.reduce((far, s, k) => saved.done[s.id] ? k : far, -1);
  // a win opens the next two stages: nobody is stuck on one mission, and whoever played before there were missions keeps every map they had opened
  const open = k => k === 0 || (furthest() >= 0 && k <= furthest() + 2);
  const goal = () => { const k = STAGES.findIndex(s => !saved.done[s.id]); return k < 0 ? STAGES.length - 1 : k; }; // the first stage not won yet
  const nameOf = s => s.mission ? MISSIONS[s.mission].title : stageMap(s).name;
  const clockOf = t => `${Math.floor(t / 60)}분 ${Math.round(t) % 60}초`;
  const bestOf = (s, d) => s.mission === 'hold' ? `${LEVELS[d.level]} 난이도에서 이겼습니다.` : `최고 기록은 ${LEVELS[d.level]} ${clockOf(d.time)}입니다.`; // holding out always takes as long
  const cards = () => [...list.querySelectorAll('input')];
  const first = { title: $('title').textContent, story: $('story').textContent };
  let cur = 0;      // the chosen stage
  let auto = false; // begin as soon as the map is drawn
  let drawing = false;

  function show() { // the cards, the lines below them and the buttons
    list.hidden = !on(); maps.hidden = on() || grave() || naval();
    cards().forEach((input, k) => {
      const d = saved.done[STAGES[k].id], locked = !open(k);
      input.disabled = locked || drawing; input.checked = k === cur;
      input.parentNode.querySelector('.stage').innerHTML = `스테이지 ${k + 1}<i>${locked ? '잠김' : d ? `완료, ${LEVELS[d.level]}` : '도전'}</i>`;
    });
    const s = STAGES[cur], d = saved.done[s.id], mission = on() ? s.mission : alone() ? 'survive' : grave() && 'zombie'; // survival.js, zombie.js
    $('brief').hidden = !on();
    $('brief').textContent = s.brief + (d ? ` ${bestOf(s, d)}` : '');
    $('panel').classList.toggle('goals', !!mission);
    if (mission) $('missiongoal').innerHTML = MISSIONS[mission].goals.map(t => `<li>${grave() ? t.replace('무전 벙커', yardPicked().heart) : t}</li>`).join('');
    if (battle?.over && battle.stage === (on() ? cur : undefined)) return; // the result screen keeps its own buttons
    if (!drawing) plain();
  }
  function plain() { // one button that starts what is chosen
    next.hidden = true; go.classList.remove('second');
    go.textContent = on() ? `스테이지 ${cur + 1} 시작` : saved.mode === 'watch' ? '관전 시작' : saved.mode === 'online' ? '대전 시작' : alone() ? '생존전 시작' : grave() ? '방어 시작' : naval() ? '출항' : '전투 시작';
  }
  function heading() { // what the chosen stage is about, in place of the result of the last battle
    const m = MISSIONS[on() ? STAGES[cur].mission : alone() ? 'survive' : grave() && 'zombie'];
    if (naval()) { $('title').textContent = `해상전: ${seaPicked().name}`; $('story').textContent = duel() && seaPicked().duelStory || seaPicked().story || FLEET_WORDS.story; $('goal').hidden = true; return; }
    $('title').textContent = m ? alone() || grave() ? m.title : `임무: ${m.title}` : first.title; $('story').textContent = m ? grave() && yardPicked().story || m.story : first.story;
    $('goal').hidden = false;
  }
  function rest() { // after the first lesson, which is always held on the first map
    plain();
    if (on()) select(goal()); else { show(); ground(); }
    if (!battle.over) heading();
  }
  function ground() { chooseMap(duel()?.ground ? duel().ground() : grave() ? yardPicked() : naval() ? seaPicked() : chart.only || chart.mode ? MAPS[+maps.querySelector('input:checked')?.value || 0] : chart); } // a graveyard for its own mode, and one of the usual maps for the others
  function select(k) { // as if its card had been pressed
    cur = k;
    const map = stageMap(STAGES[k]), input = maps.querySelectorAll('input')[STAGES[k].map];
    if (map === chart) return ready();
    drawing = true; show();
    if (!input) { chooseMap(map); return; }
    input.checked = true; input.dispatchEvent(new Event('change', { bubbles: true })); // mapselect.js draws it and tells when it is ready
  }
  function ready() {
    const was = drawing; drawing = false; show();
    if (was && !auto) cards()[cur].focus({ preventScroll: true });
    if (auto) { auto = false; go.click(); }
  }

  function begin(level) { // right after newBattle()
    next.hidden = true; go.classList.remove('second');
    if (alone()) { battle.level = level; beginMission('survive'); say(`생존전. ${chart.name}`); }
    if (grave()) { battle.level = level; beginMission('zombie'); say('포좌를 눌러 무기를 놓으세요'); }
    if (naval()) { battle.level = level; beginFleet(); } // seascreen.js
    if (!on()) return;
    const s = STAGES[cur];
    battle.stage = cur; battle.level = level;
    const [aim, pay] = level >= 2 && s.hard || [1, 1]; // hard: further factors on the hard level and above, for missions that hardly feel it otherwise
    battle.aim[1] *= s.aim * aim; battle.pay[1] *= s.pay * pay;
    if (s.mission) beginMission(s.mission);
    say(`스테이지 ${cur + 1}. ${nameOf(s)}`);
  }
  function over(won) { // right after the result is shown
    const k = battle.stage;
    if (surviving()) survival.over();
    if (undead()) graveyard.over();
    if (k === undefined) return;
    const s = STAGES[k], d = saved.done[s.id];
    $('title').textContent = `스테이지 ${k + 1} ${won ? '승리' : '패배'}`;
    if (won) {
      if (!d || battle.level > d.level || (battle.level === d.level && battle.time < d.time)) saved.done[s.id] = { level: battle.level, time: battle.time };
      save();
      const to = STAGES.findIndex((q, n) => n > k && !saved.done[q.id]), then = to >= 0 ? to : k + 1 < STAGES.length ? k + 1 : goal();
      if (STAGES.every(q => saved.done[q.id])) { $('title').textContent = '모든 스테이지 완료'; $('story').textContent += battle.level < 3 ? ' 난이도를 올려 다시 도전할 수 있습니다.' : ''; }
      else { next.value = then; next.textContent = `다음 스테이지: ${nameOf(STAGES[then])}`; next.hidden = false; go.classList.add('second'); next.focus({ preventScroll: true }); }
    }
    show();
  }

  list.insertAdjacentHTML('beforeend', STAGES.map((s, k) => `<label><input type="radio" name="stage" value="${k}"><canvas aria-hidden="true"></canvas><span class="stage"></span><b>${nameOf(s)}</b><small>${s.mission ? `임무, ${stageMap(s).name}` : stageMap(s).about}</small></label>`).join(''));
  $('mode').querySelector(`[value=${saved.mode}]`).checked = true;
  document.querySelector(`input[name=level][value="${saved.level}"]`).checked = true;
  list.addEventListener('change', e => { select(+e.target.value); heading(); });
  $('mode').addEventListener('change', e => {
    saved.mode = e.target.value; save();
    if (on()) { const here = STAGES.findIndex((s, k) => stageMap(s) === chart && open(k) && !saved.done[s.id]); select(here < 0 ? goal() : here); } else { show(); ground(); }
    heading();
  });
  $('levels').addEventListener('change', e => { if (e.target.name === 'level') { saved.level = +e.target.value; save(); } });
  next.addEventListener('click', () => { next.hidden = true; auto = true; select(+next.value); });
  addEventListener('mapchosen', ready);
  addEventListener('battlefieldready', () => { // go on where the player left off
    list.querySelectorAll('canvas').forEach((c, k) => {
      const { mission } = STAGES[k], m = stageMap(STAGES[k]);
      mapPreview(mission ? { ...m, points: m.points.filter((p, n) => p.kind === 'base' || MISSIONS[mission].stars.includes(n)).concat((MISSIONS[mission].marks || []).map(([x, y]) => ({ kind: 'victory', x, y }))).concat(mission === 'convoy' ? [{ kind: 'victory', x: MISSION.convoy.route.at(-1)[0], y: MISSION.convoy.route.at(-1)[1] }] : []) } : m, c);
    });
    cur = on() ? goal() : 0; heading();
    if (on()) select(cur); else { show(); ground(); }
  });
  const resumed = k => { if (k !== undefined) { cur = k; show(); } }; // a saved match has been taken up again: its own stage is the chosen one
  return { begin, over, rest, resumed };
})();
