// The other lessons: the commander, the sea battle, fighting indoors and the zombie defence. What runs them, and the shape of a course, is in tutorial.js.
// Nothing here goes by a commander's name or by how many there are: who leads, his squad, his call and its words are all read from BOSSES and CALLS.
// Also the list of lessons on the start menu, and the button for it on the pages of the sea battle and the zombie defence.
'use strict';
{
  const { mouse, finger, near, foes, flagged, enemy, noFlags } = lessonKit;
  const press = (name, key) => `<b>${name}</b>${mouse(`(${key})`)}`, one = id => [$(id)];
  const rich = (manpower, fuel) => { stock[0].manpower = Math.max(stock[0].manpower, manpower); stock[0].fuel = Math.max(stock[0].fuel, fuel); };
  const peace = () => { score[1] = MATCH.score; noFlags(); };
  const put = (type, x, y, face) => { const s = missionSquad(0, type, x, y, face); s.dest = [x, y]; return s; };
  const aimingFor = kind => aiming?.kind === kind;
  const callTap = kind => aimingFor(kind) ? [] : callMenu.classList.contains('open') ? [...callMenu.querySelectorAll(`[data-call="${kind}"]`)] : one('strike');

  /* ---------- the commander ---------- */
  const leader = () => { const picked = bossPicked(), all = Object.keys(BOSSES); return BOSSES[picked] ? picked : all[0]; }; // whoever is chosen for the next battle
  const own = () => bossOf(0), ownCall = () => CALLS[own().call];
  let spot = null, readyAt = 0, called = -1, tried = 0; // where the call may go, and when it was made
  const fits = (x, y) => !whyNotHere(0, own().call, x, y);
  function findSpot() { // on the enemy if the call allows it; else on open ground, if it can be made there; else on our own men or vehicles
    const s = guardOf(0) || mine()[0], ring = [];
    if (s) for (const r of [9, 11]) for (let k = 0; k < 12; k++) { const [x, y] = [s.x + Math.cos(k * .524) * r, s.y + Math.sin(k * .524) * r]; if (!nav[cellAt(x, y)] && !near(x, y, 8)) ring.push([x, y]); }
    const p = [...foes().map(o => [o.x, o.y]), ...ring, ...mine().map(o => [o.x, o.y])].find(([x, y]) => fits(x, y));
    return p ? { x: p[0], y: p[1] } : null;
  }
  function facing(s, r, wide) { // a free place in sight of this squad, away from the enemy's headquarters: the nearer the way to the middle of the map, the better
    const to = Math.atan2(-s.y, -s.x), [bx, by] = BASES[1];
    for (let k = 0; k < 16; k++) {
      const a = to + (k + 1 >> 1) * (k % 2 ? 1 : -1) * .39, x = s.x + Math.cos(a) * r, y = s.y + Math.sin(a) * r;
      if (!nav[cellAt(x, y)] && kindAt(x, y) !== KIND_WATER && edgeOf(x, y) < .85 && Math.hypot(x - bx, y - by) > 20 && seen[0][cellAt(x, y)]) return [x - Math.sin(a) * wide, y + Math.cos(a) * wide];
    }
    return [s.x + Math.cos(to) * r, s.y + Math.sin(to) * r];
  }
  COURSES.push({ key: 'boss', name: '지휘관', icon: 'medal', about: '호위대를 이끌고 전용 능력 쓰기', unit: '분대', ground: () => MAPS[0], side: () => BOSSES[leader()].side, teaches: 'calls',
    begin() {
      battle.aim[1] = .12; beginBoss(leader(), null); spot = null; called = -1; tried = 0;
      const s = guardOf(0);
      raise(0, 'rifle', 4);
      return s;
    },
    keep(dt) {
      peace(); rich(600, 200);
      if (!guardOf(0) && battle.away[0] !== null) battle.away[0] = Math.min(battle.away[0], battle.time + 8); // a lesson does not wait that long
    },
    end: { title: '지휘관 튜토리얼 완료', story: '전투를 시작하기 전에 지휘관을 고르면 호위대와 전용 능력을 함께 쓸 수 있습니다. 지휘관마다 무기와 능력이 다르니 여러 명을 써 보세요. 적에게도 지휘관이 있을 수 있습니다. 적 호위대를 모두 쓰러뜨리면 돌아올 때까지 적의 전용 능력도 막힙니다.' },
    steps: [
      { title: '지휘관과 호위대', free: true, at: () => { const s = guardOf(0); return s && { x: s.x, y: s.y, high: 5.4, bare: true }; },
        text: () => `<b>${own().name}</b>이 직접 전장에 나왔습니다. 노란 화살표 아래의 <b>${UNITS[battle.boss[0]].name}</b>가 지휘관의 분대이고, 무기는 ${own().arms}입니다. ${mouse('<b>왼쪽 클릭</b>')}${finger('분대나 아래 카드를 <b>눌러</b>')}${mouse('으로')} 고르세요.`,
        done: () => chosen().some(isGuard) },
      { title: '호위대로 싸우기', at: () => foes()[0] && { x: foes()[0].x, y: foes()[0].y, high: 6, bare: true }, begin: () => { const s = guardOf(0) || mine()[0]; lookAround(0); enemy(...freeNear(...facing(s, 12, 0)), 3); },
        text: `호위대는 보통 소총 분대보다 강합니다. 앞에 나타난 적을 ${mouse('<b>오른쪽 클릭</b>해')}${finger('향해 호위대를 <b>끌어 놓아</b>')} 공격하세요.`,
        each: () => foes().forEach(o => { if (o.men.length < 2) orderRetreat(o); }), done: () => !foes().length },
      { title: () => `전용 능력, ${ownCall().name}`, free: true, at: () => spot && called < 0 ? spot : null, tap: () => called < 0 ? callTap(own().call) : [],
        begin() {
          const s = guardOf(0) || mine()[0]; called = -1; tried = battle.time;
          support().ready[own().call][0] = 0;
          for (const m of s.men) m.hp = m.max;
          for (const o of foes()) orderRetreat(o);
          lookAround(0); for (const wide of [-2.5, 2.5]) enemy(...freeNear(...facing(s, 11, wide)), 4);
          lookAround(0); spot = findSpot();
          if (!spot) { const car = put('tank', ...freeNear(s.x + 4, s.y + 3, gridOf('tank')), 0); for (const m of car.men) m.hp = m.max * .45; spot = findSpot(); } // a call for vehicles needs one that is damaged
          readyAt = support().ready[own().call][0];
        },
        text: () => `지휘관마다 전용 능력이 하나씩 있습니다. ${own().name}의 <b>${ownCall().name}</b>: ${own().about}. <b>지원</b> 버튼에서 ${press(ownCall().name, ownCall().letter)}${josa(ownCall().name, '을', '를').slice(-1)} 고르고 노란 표시를 ${mouse('클릭하세요.')}${finger('눌렀다 떼세요.')}`,
        now: () => called >= 0 ? ownCall().done() : aimingFor(own().call) ? '노란 표시에 부르세요' : '',
        each() {
          if (called >= 0) return;
          if (support().ready[own().call][0] > readyAt || support().list.some(a => a.team === 0 && a.kind === own().call)) { called = battle.time; return; }
          spot = findSpot(); if (spot) tried = battle.time;
        },
        done: () => called >= 0 ? battle.time - called > Math.min(12, (SUPPORT[own().call].fuse || 0) + 5) : battle.time - tried > 12 }, // no place for it at all: never stuck here
      { title: '지휘관 지키기', free: true, at: () => { const s = guardOf(0); return s && { x: s.x, y: s.y, high: 5.4, bare: true }; }, tap: () => chosen().some(isGuard) ? one('back') : [],
        text: () => `지휘관은 호위대에서 <b>마지막에</b> 쓰러집니다. 모두 쓰러지면 ${backOf(0)}초 뒤에 새 호위대와 돌아오고, 그동안 전용 능력을 부를 수 없습니다. 위험할 때는 호위대를 고르고 ${press('후퇴', 'R')}를 누르세요. 지금 해 보세요.`,
        now: () => { const s = guardOf(0); return !s ? '호위대가 돌아오고 있습니다' : s.state === 'retreat' ? '본부로 물러나는 중' : ''; },
        done: () => { const s = guardOf(0); return s && s.state === 'retreat'; } },
    ] });

  /* ---------- the sea ---------- */
  const flagship = () => mine().find(isShip), hull = () => { const s = flagship(); return s ? healthOf(s) : 1; }, fortFlag = () => POINTS[2];
  const hulk = (type, x, y, share, yaw) => { const s = addSquad(1, type, nameOf(1, type), x, y, yaw); s.seenAt = battle.time; for (const m of s.men) m.hp = m.max * share; return s; };
  COURSES.push({ key: 'sea', name: '해상전', icon: 'anchor', about: '배를 몰아 포격, 어뢰, 수리까지', unit: '배', ground: () => STRAIT, teaches: 'calls',
    begin() { const w = sea(); w.mines = []; w.banks = []; support().clouds = []; return put('destroyer', -23.5, 21, -.6); }, // clear water: no mines, no fog
    again() { put('destroyer', -23.5, 21, -.6); say('항구에서 새 구축함이 나옵니다'); },
    keep() {
      peace();
      for (const m of ships()) if (!m.team) { m.hp = Math.max(m.hp, m.max * .35); for (let k = 0; k < 4; k++) m.sea.water[k] = Math.min(m.sea.water[k], .3); } // she does not sink here
      for (const f of sea().forts) if (POINTS[f.point].owner !== 0) f.shot = 3;
    },
    end: { title: '해상전 튜토리얼 완료', story: '해상전도 ★ 부표를 적보다 많이 차지하면 이기고, 적의 배를 격침하면 적 점수가 더 크게 줄어듭니다. 순양함과 전함은 크고 느려서 여울을 지나지 못하고, 잠수함은 물속에 숨어 다가갑니다. 유전을 쏘면 크게 터지니 적이 옆에 있을 때 노리고, 떠다니는 기뢰는 피하거나 구축함으로 치우세요.' },
    steps: [
      { title: '배 움직이기', at: () => ({ x: -19, y: 17.5 }),
        text: `구축함 한 척을 맡았습니다. ${mouse('배를 <b>왼쪽 클릭</b>으로 고르고 노란 표시를 <b>오른쪽 클릭</b>하세요.')}${finger('배를 <b>손가락으로 끌어</b> 노란 표시에 놓으세요.')} 배는 천천히 돌고, 멈출 때도 조금 미끄러집니다.`,
        done: () => near(-19, 17.5, 3.4) },
      { title: '부표 점령하기', at: () => ({ x: fortFlag().x, y: fortFlag().y, high: 5.6 }),
        text: () => `바다에서는 <b>부표</b>가 거점입니다. ${fortFlag().name}의 원 안으로 배를 ${mouse('보내세요.')}${finger('끌어 놓으세요.')} 점령하면 섬의 대포가 우리 편이 되어 적을 쏩니다.`,
        now: () => flagged(fortFlag()) && `점령 ${flagged(fortFlag())}%`, done: () => fortFlag().owner === 0 },
      { title: '옆으로 서서 쏘기', at: () => foes()[0] && { x: foes()[0].x, y: foes()[0].y, high: 6, bare: true }, begin: () => hulk('destroyer', 1, 14.5, .5, 2),
        text: `적 구축함입니다. ${mouse('배를 고르고 적을 <b>오른쪽 클릭</b>하세요.')}${finger('배를 적 위로 <b>끌어 놓으세요.</b>')} 배는 알아서 거리를 두고 <b>옆으로</b> 섭니다. 그래야 앞뒤 포탑이 모두 쏠 수 있습니다.`,
        now: () => foes()[0] && `적 선체 ${Math.ceil(healthOf(foes()[0]) * 100)}%`, done: () => !foes().length },
      { title: '어뢰 쏘기', free: true, at: () => foes()[0] && { x: foes()[0].x, y: foes()[0].y }, tap: () => callTap('torpedo'),
        begin: () => { sea().torpedoes = []; const s = flagship(), a = s ? Math.atan2(12 - s.y, 2 - s.x) : 0; const p = s ? freeNear(s.x + Math.cos(a) * 11.5, s.y + Math.sin(a) * 11.5, gridOf('cruiser')) : [0, 0]; hulk('cruiser', ...p, .3, a + Math.PI / 2); },
        each() { for (const m of ships()) if (!m.team) m.sea.load = Math.min(m.sea.load, 4); for (const s of foes()) for (const m of s.men) { m.sea.v = 0; for (const g of m.sea.guns) g.shot = 9; } },
        text: () => `단단한 순양함에는 <b>어뢰</b>가 잘 통합니다. <b>지원</b> 버튼에서 ${press(CALLS.torpedo.name, CALLS.torpedo.letter)}를 고르고 적 배를 ${mouse('클릭하세요.')}${finger('눌렀다 떼세요.')} 어뢰는 느리니 움직이는 배는 앞쪽을 겨누고, 멀면 더 다가가세요.`,
        now: () => { const s = flagship(), o = foes()[0]; return !s || !o ? '' : sea().torpedoes.length ? '어뢰가 가고 있습니다' : Math.hypot(s.x - o.x, s.y - o.y) > TORPEDO_REACH ? '너무 멉니다. 더 다가가세요' : s.men[0].sea.load > 0 ? `장전 중 ${Math.ceil(s.men[0].sea.load)}초` : aimingFor('torpedo') ? '적 배를 겨누세요' : ''; }, done: () => !foes().length },
      { title: '항구에서 고치기', free: true, at: () => ({ x: BASES[0][0] + 1.5, y: BASES[0][1] - 1.5 }), tap: () => chosen().length && flagship()?.state !== 'retreat' && !atBase(flagship()) ? one('back') : [],
        begin() { for (const m of ships()) if (!m.team) m.hp = m.max * .4; },
        text: `우리 배도 많이 상했습니다. 배를 고르고 ${press('후퇴', 'R')}를 누르면 <b>항구</b>로 돌아갑니다. 항구에 서 있으면 선체, 불, 새는 물, 부서진 포탑을 모두 고칩니다.`,
        now: () => { const s = flagship(); return !s ? '' : `${atBase(s) ? '수리 중, ' : s.state === 'retreat' ? '항구로 가는 중, ' : ''}선체 ${Math.ceil(hull() * 100)}%`; },
        done: () => { const s = flagship(); return s && atBase(s) && s.state === 'hold' && hull() > .7; } },
    ] });

  /* ---------- indoors ---------- */
  const office = () => MAPS.find(m => m.name === '정부청사'), file = () => POINTS[1]; // the flag of the room behind the one that is stormed
  const holes = () => things.filter(t => t.kind === 'partition' && t.stage > 1).length;
  const wallHere = () => { const x = -19.5, y = 12; return things.filter(t => t.kind === 'partition' && !t.stage && acrossWall(t) && Math.abs(middle(t).y - y) < .6).sort((a, b) => Math.abs(middle(a).x - x) - Math.abs(middle(b).x - x))[0]; };
  COURSES.push({ key: 'indoor', name: '실내전', icon: 'house', about: '문, 폭약, 방 안의 깃발', unit: '분대', ground: office, teaches: 'dig',
    begin() { return put('rifle', -21, 21, -Math.PI / 2); },
    keep() { peace(); rich(100, 60); },
    end: { title: '실내전 튜토리얼 완료', story: '실내에는 차량도, 포격도, 폭격도 없습니다. 문 하나를 기관총이 지키면 정면으로는 뚫기 어려우니, 한 분대가 문을 겨누는 동안 다른 분대가 옆 벽을 폭파해 들어가세요. 적도 폭약을 씁니다. 벽 너머에서 소리가 나면 그 벽에서 떨어지세요.' },
    steps: [
      { title: '문 지나기', at: () => ({ x: -20, y: 14.2 }),
        text: `건물 안입니다. 문은 병사가 다가가면 저절로 열리고 잠시 뒤 닫힙니다. <b>닫힌 문은 시야와 총알을 막습니다.</b> 분대를 문 너머 복도의 노란 표시로 ${mouse('보내세요.')}${finger('끌어 놓으세요.')}`,
        done: () => near(-20, 14.2, 2.4) },
      { title: '벽에 폭약 붙이기', at: () => { const t = wallHere(); return t && !battle.charges?.length ? { ...middle(t), high: 2 } : null; },
        begin: () => { enemy(-23, 7.6, 4).face = Math.PI / 2; for (const o of foes()) o.dest = [o.x, o.y]; },
        tap: () => !chosen().some(digs) ? [] : placing ? placing.touch ? one('digyes') : [] : digMenu.hidden ? one('dig') : [...digMenu.querySelectorAll('[data-kind=charge]')],
        text: () => `벽 너머 방에서 적이 문을 겨누고 있습니다. 문 대신 <b>벽</b>으로 들어갑시다. 분대를 고르고 ${press('진지', 'I')}에서 <b>${FORT.charge.name}</b>${josa(FORT.charge.name, '을', '를').slice(-1)} 고른 뒤, 노란 표시의 벽${mouse('을 클릭하세요.')}${finger('까지 끌어 맞추고 <b>여기에 짓기</b>를 누르세요.')}`,
        now: () => battle.charges?.length ? '곧 터집니다' : mine().some(s => s.dig) ? '폭약을 붙이는 중' : '', done: () => holes() > 0 },
      { title: '뚫린 벽으로 들어가기', at: () => foes()[0] && { x: foes()[0].x, y: foes()[0].y, high: 6, bare: true },
        text: `폭발에 방 안의 적이 <b>엎드려 있습니다.</b> 정신을 차리기 전에 뚫린 벽으로 들어가 ${mouse('적을 <b>오른쪽 클릭</b>해')}${finger('적에게 분대를 <b>끌어 놓아</b>')} 공격하세요.`,
        each: () => foes().forEach(o => { if (o.men.length < 2) orderRetreat(o); }), done: () => !foes().length },
      { title: '방 안의 깃발', at: () => ({ x: file().x, y: file().y, high: 5.6 }),
        text: () => `실내의 깃발은 <b>같은 방에 들어가야</b> 점령됩니다. 벽 너머에서는 원 안에 있어도 소용이 없습니다. 문을 지나 ${file().name}의 깃발로 분대를 ${mouse('보내세요.')}${finger('끌어 놓으세요.')}`,
        now: () => flagged(file()) && `점령 ${flagged(file())}%`, done: () => file().owner === 0 },
    ] });

  /* ---------- the zombies ---------- */
  const pads = () => battle.mission.pads, gateNow = () => battle.mission.gates[2];
  let goal = 0, late = 0, raids = 0, raidAt = -1;
  const atPad = p => p ? { x: p.x, y: p.y, high: 1.6 } : null;
  function rouseAt(a, r, n) { for (let k = 0; k < n; k++) { const b = a + (Math.random() - .5) * .5, d = r + Math.random() * 5; rouse('walker', ...freeNear(Math.cos(b) * d, Math.sin(b) * d)); } }
  COURSES.push({ key: 'zombie', name: '좀비 디펜스', icon: 'skull', about: '포좌, 바리케이드, 폭격으로 버티기', unit: '분대', ground: () => GRAVEYARD,
    begin() { beginMission('zombie'); battle.mission.tigers = 99; return mine()[0]; }, // no big one comes in a lesson
    again() { put('rifle', ...freeNear(...BASES[0]), .8); },
    keep() {
      battle.mission.purse = -1e9; // the dead come only from here
      const house = bunkerOf(); if (house) house.hp = Math.max(house.hp, house.full * .5);
    },
    end: { title: '좀비 튜토리얼 완료', story: '실제 방어전에서는 좀비가 사방에서 끝없이 몰려오고, 갈수록 빠른 좀비, 단단한 좀비, 보스가 섞입니다. 가운데 건물이 무너지면 끝나고, 얼마나 버텼는지가 기록으로 남습니다. 생산에서는 자금으로 분대와 전차도 뽑을 수 있습니다. 쓰러진 아군은 8초 뒤 좀비로 일어나니 조심하세요.' },
    steps: [
      { title: '포좌에 무기 놓기', free: true, at: () => atPad(pads().find(p => !p.type)), text: `좀비를 막아 가운데 건물을 지키는 싸움입니다. 노란 표시의 <b>빈 포좌</b>를 ${mouse('클릭하고')}${finger('누르고')} 무기를 하나 고르세요. 무기값은 좀비를 처치해 번 <b>자금</b>으로 냅니다.`,
        begin: () => rich(320, 0), now: () => padOpen() >= 0 && !pads()[padOpen()]?.type ? '무기를 고르세요' : '', done: () => pads().filter(p => p.type).length > 2 },
      { title: '무기 강화하기', free: true, at: () => atPad(pads().find(p => p.type)), text: `이미 놓은 무기를 ${mouse('클릭하면')}${finger('누르면')} <b>강화</b>하거나 쏘는 방향을 바꿀 수 있습니다. 노란 표시의 무기를 한 단계 올려 보세요.`,
        begin: () => rich(260, 0), tap: () => [...$('padmenu').querySelectorAll('[data-act=raise]')], done: () => pads().some(p => p.level > 1) },
      { title: '바리케이드 고치기', at: () => { const g = gateNow(); return { x: g.x * .74, y: g.y * .74 }; }, begin: () => hurtGate(gateNow(), ZOMBIE.gate * .55),
        text: `문 네 곳의 <b>바리케이드</b>가 좀비를 막습니다. 하나가 부서졌습니다. 분대를 그 옆의 노란 표시에 ${mouse('보내세요.')}${finger('끌어 놓으세요.')} 서 있기만 해도 고쳐집니다.`,
        now: () => `바리케이드 ${Math.floor(gateNow().hp / ZOMBIE.gate * 100)}%`, done: () => gateNow().hp >= ZOMBIE.gate },
      { title: '몰려오는 좀비 막기', free: true, begin: () => { goal = battle.mission.kills + 15; late = 0; },
        text: '좀비가 옵니다. 포좌는 알아서 쏘니 어느 쪽이 약한지 살피고, 번 자금으로 무기를 더 놓거나 강화하세요. 문이 뚫리면 분대를 보내 막으세요.',
        each: dt => { if ((late -= dt) < 0 && deadCount() < 14) { late = 2.4; const g = chart.graves[Math.random() * chart.graves.length | 0]; rouseAt(Math.atan2(g.y, g.x), 15, 2); } },
        now: () => `처치 ${Math.max(0, 15 - goal + battle.mission.kills)}/15`, done: () => battle.mission.kills >= goal },
      { title: '폭격 부르기', free: true, tap: () => raidAt >= 0 || aiming ? [] : one('raid'),
        at: () => { const s = raidAt < 0 && squads.filter(o => o.horde && o.men.length).sort((a, b) => b.men.length - a.men.length)[0]; if (!s) return null; const n = s.men.length; return { x: s.men.reduce((a, o) => a + o.x, 0) / n, y: s.men.reduce((a, o) => a + o.y, 0) / n }; },
        begin() { const m = battle.mission; m.gauge = raidNeed(m); raids = m.raids; raidAt = -1; for (const s of squads) if (s.horde) { men = men.filter(o => o.squad !== s); s.men = []; } const g = chart.graves[0]; rouseAt(Math.atan2(g.y, g.x), 17, 26); },
        each() { const m = battle.mission; if (raidAt < 0 && m.raids > raids) raidAt = battle.time; if (raidAt < 0) { m.gauge = raidNeed(m); if (deadCount() < 12) { const g = chart.graves[0]; rouseAt(Math.atan2(g.y, g.x), 17, 14); } } },
        text: () => `좀비를 연달아 처치하면 <b>폭격</b>이 충전됩니다. 지금은 가득 찼습니다. ${press('폭격', CALLS.air.letter)}을 누르고 좀비가 가장 많이 뭉친 곳을 ${mouse('클릭하세요.')}${finger('눌렀다 떼세요.')}`,
        now: () => raidAt >= 0 ? '폭격기가 옵니다' : aiming ? '좀비 떼의 한가운데를 고르세요' : '', done: () => raidAt >= 0 && battle.time - raidAt > ZOMBIE.bombs.fuse + 2.5 },
    ] });

  /* ---------- choosing one ---------- */
  const box = $('lessons');
  box.innerHTML = COURSES.map((c, k) => `<button type="button" data-course="${k}" data-icon="${c.icon}"><b>${c.name}</b><span>${c.about}</span></button>`).join('');
  const start = b => { const c = COURSES[b]; if ($('go').disabled) return; if (chart !== c.ground()) $('lessonwait').hidden = false; teachCourse(c); };
  box.insertAdjacentHTML('beforeend', '<p id="lessonwait" role="status" hidden>전장을 불러오는 중입니다</p>');
  box.addEventListener('click', e => { const b = e.target.closest('button'); if (b) start(b.dataset.course); });
  addEventListener('mapchosen', () => { $('lessonwait').hidden = true; });
  $('lessonmore').addEventListener('click', () => pages.show('lessons'));
  new MutationObserver(() => { if ($('panel').hidden) $('lessonmore').hidden = true; }).observe($('panel'), { attributes: true, attributeFilter: ['hidden'] }); // only on the result of a lesson
  $('learnmode').addEventListener('click', () => { const mode = $('mode').querySelector(':checked').value; start(COURSES.findIndex(c => c.key === (mode === 'naval' ? 'sea' : 'zombie'))); });
}
