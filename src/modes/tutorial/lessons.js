// The other lessons: control groups, the commander, the sea battle, fighting indoors, the zombie defence and what it sells late in a battle. What runs them, and the shape of a course, is in tutorial.js.
// Nothing here goes by a commander's name or by how many there are: who leads, his squad, his call and its words are all read from BOSSES and CALLS.
// Also the list of lessons on the start menu, and the button for it on the pages of the sea battle and the zombie defence.
'use strict';
{
  const { mouse, finger, near, foes, flagged, enemy, noFlags, look } = lessonKit;
  const press = (name, key) => `<b>${name}</b>${mouse(`(${key})`)}`, one = id => [$(id)];
  const rich = (manpower, fuel) => { stock[0].manpower = Math.max(stock[0].manpower, manpower); stock[0].fuel = Math.max(stock[0].fuel, fuel); };
  const peace = () => { score[1] = MATCH.score; noFlags(); };
  const put = (type, x, y, face) => { const s = missionSquad(0, type, x, y, face); s.dest = [x, y]; return s; };
  const aimingFor = kind => aiming?.kind === kind;
  const callTap = kind => aimingFor(kind) ? [] : callMenu.classList.contains('open') ? [...callMenu.querySelectorAll(`[data-call="${kind}"]`)] : one('strike');

  /* ---------- several squads as one ---------- */
  let pair = [], guns = [], calledUp = false, covering = false, seenLast = -1; // the two rifle squads, the two that support them; has the group been picked by its number?
  const alive = list => list.filter(s => s.men.length), tiedAs = list => { const n = alive(list)[0]?.group; return n && alive(list).every(s => s.group === n) ? n : 0; }; // the number of the group these are in together
  const only = list => chosen().length === alive(list).length && alive(list).every(s => picked.has(s)), names = list => list.map(s => s.name).join(', ');
  const badgeOf = s => s && { x: s.x, y: s.y, high: 5.4, bare: true }, touching = () => document.body.classList.contains('touch');
  const nextOf = list => only(list) || tiedAs(list) ? null : badgeOf(alive(list).find(s => !picked.has(s))), tieTap = list => only(list) && !tiedAs(list) ? one('tie') : touching() && !multi && !tiedAs(list) ? one('multi') : [];
  const tieButton = n => [...$('ties').querySelectorAll(`[data-g="${n}"]`)];
  const gather = (list, more) => only(list) ? '' : chosen().some(s => !list.includes(s)) ? `${names(alive(list))}만 고르세요` : more || '';
  COURSES.push({ key: 'groups', name: '부대지정', icon: 'multi', about: '여러 분대를 묶어 한 번에 움직이기', unit: '분대', ground: () => MAPS[0], side: () => 'allies', teaches: 'groups',
    begin() { guns = []; calledUp = false; pair = [put('rifle', ...freeNear(-13.6, -3.4), 0), put('rifle', ...freeNear(-12.6, 1.4), 0)]; return pair[0]; },
    again() { pair = [put('rifle', ...freeNear(-13.6, -3.4), 0), put('rifle', ...freeNear(-12.6, 1.4), 0)]; say('본부에 새 분대가 왔습니다'); },
    keep() { peace(); },
    end: { title: '부대지정 튜토리얼 완료', story: () => `묶은 분대는 카드와 머리 위에 부대 번호가 붙습니다. ${touching() ? '부대에 분대를 더하려면 부대 번호를 누르고 여러 분대 버튼을 켠 다음, 더할 분대와 묶기를 차례로 누르세요.' : '분대를 고르고 Tab과 Shift를 누른 채 숫자를 누르면 그 부대에 더해집니다. 묶지 않은 숫자는 전처럼 그 번호의 분대를 고릅니다.'} 부대를 고르고 풀기를 누르면 다시 따로 움직입니다. 분대 하나는 한 부대에만 들어가고, 부대는 전투가 끝나면 사라집니다. 해상전의 배와 좀비 디펜스의 분대도 묶을 수 있습니다.` },
    steps: [
      { title: '여러 분대 함께 고르기', free: true, at: () => nextOf(pair), tap: () => touching() && !multi && !only(pair) ? one('multi') : [],
        text: `소총 분대 두 개를 함께 고릅시다. ${mouse('빈 땅에서 <b>왼쪽 버튼을 누른 채 끌어</b> 두 분대를 상자 안에 넣으세요. <b>Shift</b>를 누른 채 하나씩 클릭해도 됩니다.')}${finger('<b>여러 분대</b> 버튼을 켜고 두 분대나 아래 카드를 차례로 누르세요.')}`,
        now: () => gather(pair, chosen().length ? '한 분대를 더 고르세요' : ''), done: () => only(pair) },
      { title: '부대로 묶기', free: true, at: () => nextOf(pair), tap: () => tieTap(pair),
        text: `고른 분대를 한 부대로 묶습니다. ${mouse('<b>Tab</b>을 누른 채 <b>1</b>을 누르세요. <b>묶기</b> 버튼을 눌러도 됩니다.')}${finger('<b>묶기</b> 버튼을 누르세요.')}`,
        now: () => gather(pair, '소총 분대 두 개를 먼저 고르세요'), done: () => tiedAs(pair) > 0 },
      { title: '번호로 부르기', free: true, at: () => ({ x: -3.6, y: -1.4 }), tap: () => tiedNow() && tiedNow() === tiedAs(pair) ? [] : tiedAs(pair) ? tieButton(tiedAs(pair)) : tieTap(pair),
        begin() { calledUp = false; pick([]); },
        text: () => `이제 번호 하나로 부대 전체를 고릅니다. ${mouse(`숫자 <b>${tiedAs(pair)}</b>을 누르고 노란 표시를 <b>오른쪽 클릭</b>하세요. 숫자를 한 번 더 누르면 화면이 부대로 갑니다.`)}${finger(`번호 <b>${tiedAs(pair)}</b> 버튼을 누르면 골라집니다. 그 버튼을 노란 표시로 <b>끌어 놓으세요.</b>`)}`,
        each() { if (tiedNow() && tiedNow() === tiedAs(pair)) calledUp = true; },
        now: () => !tiedAs(pair) ? '부대가 풀렸습니다. 두 분대를 다시 묶으세요' : !calledUp ? touching() ? '번호 버튼을 누르거나 끌어 보세요' : `숫자 ${tiedAs(pair)}을 눌러 보세요` : '',
        done: () => calledUp && alive(pair).every(s => Math.hypot(s.x + 3.6, s.y + 1.4) < 6) },
      { title: '두 번째 부대', free: true, at: () => nextOf(guns), tap: () => tieTap(guns),
        begin() { guns = [put('mg', ...freeNear(-12.4, -3.2), 0), put('mg', ...freeNear(-11.8, .6), 0)]; pick([]); setMulti(false); },
        text: () => `기관총반 두 개가 왔습니다. 같은 방법으로 함께 고르고 ${mouse('<b>Tab</b>을 누른 채 <b>다른 숫자</b>를 눌러')}${finger('<b>묶기</b>를 눌러')} 두 번째 부대를 만드세요.`,
        now: () => !tiedAs(pair) ? `${names(alive(pair))}의 부대가 풀렸습니다. 다시 묶으세요` : tiedAs(guns) && tiedAs(guns) === tiedAs(pair) ? '모두 한 부대가 됐습니다. 기관총반만 골라 따로 묶으세요' : gather(guns), done: () => tiedAs(guns) > 0 && tiedAs(pair) > 0 && tiedAs(guns) !== tiedAs(pair) },
      { title: '두 부대로 싸우기', free: true, at: () => !covering && alive(guns).length ? { x: 1, y: .4 } : foes()[0] && { x: foes()[0].x, y: foes()[0].y, high: 6, bare: true },
        begin() { pick([]); covering = false; seenLast = -1; for (const [x, y] of [[11, -7.6], [15.4, -4.4]]) { const o = enemy(...freeNear(x, y), 3); o.face = Math.PI; } },
        text: () => `개울 건너에 적이 있습니다. 기관총 부대${tiedAs(guns) ? `(<b>${tiedAs(guns)}번</b>)` : ''}를 노란 표시로 보낸 다음, 소총 부대${tiedAs(pair) ? `(<b>${tiedAs(pair)}번</b>)` : ''}${mouse('를 고르고 적을 <b>오른쪽 클릭</b>하세요.')}${finger('를 적에게 <b>끌어 놓으세요.</b>')} 기관총이 엄호하는 동안 소총 분대가 다가갑니다.`,
        each() {
          foes().forEach(o => { o.seenAt = battle.time; if (o.men.length < 2) orderRetreat(o); });
          if (alive(guns).every(s => Math.hypot(s.x - 1, s.y - .4) < 6)) covering = true;
          const now = covering ? foes().length : -1; if (now !== seenLast) { seenLast = now; look(); } // the view goes on with the sign
        },
        now: () => `남은 적 ${foes().length}분대`, done: () => !foes().length },
    ] });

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
  const quietDead = () => { beginMission('zombie'); const m = battle.mission; m.tigers = 99; for (const kind in DEAD) m.told[kind] = true; }; // no big one comes in a lesson, and no news of those who would come later
  const noNight = () => { battle.mission.purse = -1e9; const house = bunkerOf(); if (house) house.hp = Math.max(house.hp, house.full * .5); }; // the dead come only from here
  const thickest = () => { const s = squads.filter(o => o.horde && o.men.length).sort((a, b) => b.men.length - a.men.length)[0], n = s?.men.length; return s ? { x: s.men.reduce((a, o) => a + o.x, 0) / n, y: s.men.reduce((a, o) => a + o.y, 0) / n } : null; }; // the middle of the largest horde
  COURSES.push({ key: 'zombie', name: '좀비 디펜스', icon: 'skull', about: '포좌, 바리케이드, 폭격으로 버티기', unit: '분대', ground: () => GRAVEYARD,
    begin() { quietDead(); return mine()[0]; },
    again() { put('rifle', ...freeNear(...BASES[0]), .8); },
    keep() { noNight(); },
    end: { title: '좀비 튜토리얼 완료', story: '실제 방어전에서는 좀비가 사방에서 끝없이 몰려오고, 갈수록 빠른 좀비, 단단한 좀비, 보스가 섞입니다. 가운데 건물이 무너지면 끝나고, 얼마나 버텼는지가 기록으로 남습니다. 생산에서는 자금으로 분대와 전차도 뽑을 수 있습니다. 쓰러진 아군은 8초 뒤 좀비로 일어나니 조심하세요. 폭격은 지원 버튼을 누르면 나오는 창에 있습니다. 자금이 남기 시작하면 좀비 후반 강화 튜토리얼을 해 보세요.' },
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
        at: () => raidAt < 0 ? thickest() : null,
        begin() { const m = battle.mission; m.gauge = raidNeed(m); raids = m.raids; raidAt = -1; for (const s of squads) if (s.horde) { men = men.filter(o => o.squad !== s); s.men = []; } const g = chart.graves[0]; rouseAt(Math.atan2(g.y, g.x), 17, 26); },
        each() { const m = battle.mission; if (raidAt < 0 && m.raids > raids) raidAt = battle.time; if (raidAt < 0) { m.gauge = raidNeed(m); if (deadCount() < 12) { const g = chart.graves[0]; rouseAt(Math.atan2(g.y, g.x), 17, 14); } } },
        text: () => `좀비를 연달아 처치하면 <b>폭격</b>이 충전됩니다. 지금은 가득 찼습니다. ${press('폭격', CALLS.air.letter)}을 누르고 좀비가 가장 많이 뭉친 곳을 ${mouse('클릭하세요.')}${finger('눌렀다 떼세요.')}`,
        now: () => raidAt >= 0 ? '폭격기가 옵니다' : aiming ? '좀비 떼의 한가운데를 고르세요' : '', done: () => raidAt >= 0 && battle.time - raidAt > ZOMBIE.bombs.fuse + 2.5 },
    ] });

  /* ---------- the zombies, once every pit has its weapon ---------- */
  const mission = () => battle.mission, best = () => pads().find(p => p.type === 'mg' && p.level > 2), fresh4 = () => pads().find(p => p.spare !== undefined); // the pit made in the lesson
  const inMenu = (menu, ...acts) => $(menu).hidden ? [] : acts.flatMap(a => [...$(menu).querySelectorAll(a)]), openStudy = () => !$('studymenu').hidden ? [] : phone.matches && !$('make').classList.contains('open') ? one('open') : one('study');
  const spend = n => { stock[0].manpower = Math.max(stock[0].manpower, n); }; // more than enough for this step
  const afresh = n => { oneSheet(); spend(n); }; // the sheet of the step before is closed: on a phone it would lie over the next sign
  const heartAt = () => { const [x, y] = coreAt(); return { x, y, high: 4 }; }, crowd = (g, n) => { if (deadCount() < 12) rouseAt(Math.atan2(chart.graves[g].y, chart.graves[g].x), 17, n); };
  const bigCalls = () => spentOn(mission(), 'barrage') + spentOn(mission(), 'napalm');
  const steeled = () => battle.mission.gates.some(g => g.tier > 0);
  let before = 0, since = -1, turned = false;
  COURSES.push({ key: 'late', name: '좀비 후반 강화', icon: 'gear', about: '포좌가 다 찬 뒤 자금 쓰는 법', unit: '분대', ground: () => GRAVEYARD, teaches: 'late',
    begin() {
      quietDead(); const kinds = ['mg', 'flame', 'mg', 'mortar', 'at'];
      pads().forEach((p, k) => { armPad(p, kinds[k % kinds.length]); p.level = k ? 2 : 3; }); pitsOf(mission()).told = true;
      return mine()[0];
    },
    again() { put('rifle', ...freeNear(...BASES[0]), .8); },
    keep() { noNight(); },
    end: { title: '좀비 후반 강화 튜토리얼 완료', story: '포좌가 다 차면 자금을 여러 곳에 나눠 쓰세요. 무기는 5단계부터 끝없이 강화할 수 있고, 새 포좌는 두 개까지 만듭니다. 문은 콘크리트까지 올라가고, 가운데 건물은 보강할수록 피해를 덜 받습니다. 연구의 막사를 올리면 병력을 더 뽑을 수 있습니다. 같은 것을 거듭 살수록 비싸집니다. 계약은 시간 안에 다 막지 못하거나 가운데 건물이 크게 부서지면 판돈을 잃으니 버틸 만할 때 거세요.' },
    steps: [
      { title: '두 갈래 중 하나로', free: true, at: () => atPad(best()), begin: () => afresh(1200), tap: () => padOpen() === best()?.k ? inMenu('padmenu', '[data-act^=way]') : [],
        text: `포좌가 모두 찼습니다. 이제 무기를 더 키울 차례입니다. 노란 표시의 <b>3단계 무기</b>를 ${mouse('클릭하고')}${finger('누르고')} <b>두 갈래</b> 중 마음에 드는 쪽을 고르세요. 한번 고르면 철거하기 전에는 바꿀 수 없습니다.`,
        done: () => pads().some(p => p.way) },
      { title: '새 포좌 만들기', free: true, at: () => fresh4() ? atPad(fresh4()) : { ...pitSpots()[0], high: 2.4 }, begin: () => afresh(2700), tap: () => fresh4() ? [] : inMenu('padmenu', '[data-act=dig]'),
        text: `<b>자물쇠 표시</b>가 있는 자리에는 포좌를 더 만들 수 있습니다. 노란 표시의 자물쇠를 ${mouse('클릭해')}${finger('눌러')} 포좌를 만들고, 이어서 무기를 하나 놓으세요.`,
        now: () => fresh4() ? padOpen() === fresh4().k ? '놓을 무기를 고르세요' : '새 포좌를 눌러 무기를 놓으세요' : '', done: () => !!fresh4()?.type },
      { title: '문과 건물 튼튼하게', free: true, at: () => steeled() ? heartAt() : { x: gateNow().x, y: gateNow().y, high: 2 },
        begin() { afresh(900); turned = false; hurtGate(gateNow(), ZOMBIE.gate * .5); const house = bunkerOf(); house.hp = house.full * .7; },
        tap: () => ($('padmenu').getAttribute('aria-label') === chart.heart) !== steeled() ? [] : inMenu('padmenu', steeled() ? '[data-post=fix]' : '[data-post=raise]'),
        text: () => `문과 가운데 건물도 자금으로 손볼 수 있습니다. 노란 표시의 <b>문</b>을 ${mouse('클릭해')}${finger('눌러')} <b>${POSTWORK.gate.name[1]}</b>으로 강화하고, 다음에는 <b>${chart.heart}</b>를 ${mouse('클릭해')}${finger('눌러')} <b>수리</b>하세요. 분대가 없어도 바로 고쳐집니다.`,
        each() { if (steeled() && !turned) { turned = true; oneSheet(); look(); } }, // on to the building
        now: () => steeled() ? `${chart.heart} 수리하기` : '문 강화하기', done: () => steeled() && postOf(mission()).fixes > 0 },
      { title: '연구하기', free: true, begin: () => afresh(1700), tap: () => $('studymenu').hidden ? openStudy() : inMenu('studymenu', '[data-act=ammo]'),
        text: () => `연구는 진지 전체를 강하게 만듭니다. ${finger('<b>생산</b>을 열고 ')}<b>강화와 연구</b>를 눌러 <b>${STUDY.ammo.name}</b> 연구를 한 단계 올리세요. 포좌와 분대의 피해량이 함께 늘어납니다.`,
        done: () => studied('ammo') > 0 },
      { title: '분대 무장하기', free: true, at: () => chosen().some(s => takesKit(s, 'arms')) ? null : badgeOf(mine().find(s => takesKit(s, 'arms'))), begin: () => afresh(900), tap: () => !chosen().length ? [] : $('studymenu').hidden ? openStudy() : inMenu('studymenu', '[data-act=arms]', '[data-act=coat]'),
        text: () => `같은 창에서 분대도 강화합니다. 분대를 고르고 <b>강화와 연구</b>에서 <b>${KIT.arms.name}</b>이나 <b>${KIT.coat.name}</b>를 올리세요. 분대가 전멸하면 함께 사라지니 오래 살릴 분대에 쓰세요.`,
        now: () => chosen().length ? '' : '먼저 분대를 고르세요', done: () => mine().some(s => kitOf(s, 'arms') + kitOf(s, 'coat') > 0) },
      { title: '포격과 네이팜 부르기', free: true, tap: () => since >= 0 || aiming ? [] : $('firemenu').hidden ? one('raid') : inMenu('firemenu', '[data-act=barrage]', '[data-act=napalm]'), at: () => since < 0 ? thickest() : null,
        begin() { afresh(900); before = bigCalls(); since = -1; crowd(0, 26); },
        each() { if (since < 0 && bigCalls() > before) since = battle.time; if (since < 0) { spend(400); crowd(0, 14); } },
        text: () => `급할 때는 자금으로 포를 부릅니다. <b>지원</b>을 누르고 <b>${CALLS.barrage.name}</b>이나 <b>${CALLS.napalm.name}</b>을 고른 뒤, 좀비가 뭉친 곳을 ${mouse('클릭하세요.')}${finger('눌렀다 떼세요.')} 처치로 충전되는 무료 <b>폭격</b>도 이 창에 있습니다.`,
        now: () => since >= 0 ? '곧 떨어집니다' : aiming ? '좀비 떼의 한가운데를 고르세요' : '', done: () => since >= 0 && battle.time - since > 7 },
      { title: '위험한 계약', free: true, tap: () => dealsOf(mission()).pact ? [] : $('firemenu').hidden ? one('raid') : inMenu('firemenu', '[data-act=rush]'),
        begin() { afresh(900); before = dealsOf(mission()).won; },
        each() { const q = dealsOf(mission()); if (!q.pact) { q.next = Math.min(q.next, battle.time); spend(400); } }, // no waiting here, also after one that was lost
        text: () => `<b>지원</b> 창 아래쪽의 <b>위험한 계약</b>에 판돈을 걸면 더 센 떼가 옵니다. 시간 안에 모두 처치하면 몇 배로 돌려받습니다. <b>${PACT.kinds.rush.name}</b>를 골라 막아 보세요.`,
        now: () => { const m = mission(), { pact } = dealsOf(m); return !pact ? '' : battle.time < pact.at ? '곧 몰려옵니다' : `남은 좀비 ${pactLeft(m)}마리`; }, done: () => { const q = dealsOf(mission()); return q.won > before || !q.pact && q.n - q.won > 1; } }, // whoever has lost two has seen how it goes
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
