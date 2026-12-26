// What the player sees and presses in the sea battle: the ships to build in place of the squads, what a card says about a ship, the torpedo mark, firing at rigs and coastal guns.
// The rules are in sea.js, the pictures in sealook.js; choosing the mode is in stages.js, with the other modes.
'use strict';
const FLEET_WORDS = { title: '해상전: 바위 해협', story: '함대를 이끌고 ★ 세 곳을 지키세요. ★을 적보다 많이 차지하면 적 점수가 줄고, 배를 격침하면 더 크게 줄어듭니다.' };
function beginFleet() { // right after newBattle()
  battle.record = { mode: 'naval', name: `해상전: ${chart.name}`, rates: false, note: '' };
  const [aim, pay] = [[1, 1], [.96, .96], [1.04, 1.05], [1.04, 1.05]][battle.level]; battle.aim[1] *= aim; battle.pay[1] *= pay; // at sea the levels alone lie too close together
  say('배를 골라 바다로 내보내세요');
}
{
  const LAND = BUYS.slice(), FLEET_BUYS = [['boat', 'KeyQ', 'Q'], ['destroyer', 'KeyE', 'E'], ['sub', 'KeyT', 'T'], ['cruiser', 'KeyC', 'C'], ['battleship', 'KeyX', 'X'], ['flattop', 'KeyV', 'V']];
  Object.assign(SHORT, { boat: '어뢰', sub: '잠수', destroyer: '구축', cruiser: '순양', battleship: '전함', flattop: '항모', lander: '상륙' });
  const fill = makePanels;
  makePanels = () => { BUYS.splice(0, BUYS.length, ...(chart.beach ? me ? LAND : LAND.filter(b => LANDING_BUYS.includes(b[0])).concat(LANDING_FLEET) : atSea() ? FLEET_BUYS : LAND)); document.body.classList.toggle('atsea', atSea()); fill(); };
  addEventListener('mapchange', () => makePanels());
  const over = campaign.over;
  campaign.over = won => { if (atSea() && battle.record) battle.record.note = `${sea().sunk[me]}척 격침, ${sea().sunk[1 - me]}척 잃음`; over(won); };

  const zone = drawCallZone;
  drawCallZone = (kind, a, color, left, top) => { // a line from each ship that would fire, and a cross on the water
    if (kind !== 'torpedo') return zone(kind, a, color, left, top);
    for (const m of tubesFor(me, a.x, a.y)) { const d = Math.hypot(a.x - m.x, a.y - m.y); for (let r = SHIPS[m.squad.type].long / 2; r < fishOf(me).range; r += r < d ? .45 : .9) { const x = m.x + (a.x - m.x) / d * r, y = m.y + (a.y - m.y) / d * r; if (edgeOf(x, y) > .97 || solid(x, y)) break; groundDot(x, y, color, left, top); } }
    marker(a.x, a.y, color, left, top);
  };

  const pad = tapPad;
  tapPad = (at, a) => { // a rig or a coastal gun: the chosen ships fire at it
    if (!atSea() || !active() || a.moved || !chosen().length || a.kind === 'select' || a.kind === 'send' || flagAt(at)) return pad(at, a);
    const vx = at[0] + camLeft(), vy = at[1] + camTop(), hit = [...sea().rigs, ...sea().forts].find(o => { const p = project(o.x, o.y, o.rig ? 2.2 : .5); return o.hp > 0 && Math.abs(vx - p.sx) < (o.rig ? 24 : 17) && vy > p.sy - (o.rig ? 42 : 12) && vy < p.sy + (o.rig ? 26 : 12); });
    if (!hit) return pad(at, a);
    const name = POINTS[hit.point].name, list = chosen().filter(s => SHIPS[s.type]?.guns.length);
    if (hit.fort && POINTS[hit.point].owner === me || chart.beach && !chosen().some(isShip)) return pad(at, a); // squads on foot walk there
    if (!list.length) { hear('no'); say('포가 있는 배만 쏠 수 있습니다'); return true; }
    for (const s of list) orderShell(s, hit);
    orders.push({ x: hit.x, y: hit.y, at: clock, color: RED }); hear('ack'); shoutOrder('attack'); say(hit.rig ? `${name} 포격. 터질 때 가까이 있지 마세요` : `${name} 포격`); setMulti(false);
    return true;
  };
}
addEventListener('battlefieldready', () => { // on the page where the battle is set up: what there is to sail for the chosen army, and what lies in the water
  const box = $('fleet'), types = Object.keys(LINES).filter(k => k !== 'lander'), own = () => $('sidepick').querySelector(':checked')?.value || 'allies';
  box.innerHTML = '<div class="spot navy"><b></b><small></small></div>' + types.map(() => '<div><canvas aria-hidden="true"></canvas><b></b><small></small><small class="own"></small></div>').join('') + '<div class="spot"><b>바다의 시설과 지형</b><small>쏘면 폭발하는 유전, 점령한 쪽을 돕는 해안 포대, 주변을 비추는 등대, 떠다니는 기뢰, 움직이는 바다 안개, 큰 배가 못 지나는 여울(바위 해협), 큰 배만 깨는 얼음(얼음 바다), 물때에 따라 드러나는 산호초(산호 환초), 불덩이를 쏟는 화산(화산 군도)</small></div>';
  const cards = [...box.children].slice(1, -1);
  const fill = () => {
    const side = own(), navy = FACTIONS[side], all = box.firstElementChild;
    all.querySelector('b').textContent = `${navy.name} 함대`; all.querySelector('small').textContent = FLEETS[side].line;
    cards.forEach((c, k) => { const type = types[k], more = FLEETS[side].ships[type]?.more; c.querySelector('b').textContent = navy.units[type].unit?.name || UNITS[type].name; c.querySelector('small').textContent = LINES[type]; c.querySelector('.own').textContent = more || ''; unitPortrait(c.querySelector('canvas'), { type, team: 0, flag: FLAG_OF[side] }); });
  };
  fill(); $('sidepick').addEventListener('change', fill);
});
function describeShip(s) { // on the card
  const m = s.men[0], q = m.sea, h = healthOf(s), wet = waterIn(m), out = q.guns.filter(g => g.out > 0).length;
  if (wet > .4) return ['가라앉는 중', 'bad'];
  if (atBase(s) && s.state === 'hold' && (h < 1 || wet > .01 || out)) return ['수리 중', 'good'];
  if (q.fire > 0) return ['불이 남', 'bad'];
  if (q.rudder > 0) return ['키 고장', 'bad'];
  if (q.engine > 0) return ['기관 고장', 'bad'];
  if (wet > .12) return ['물이 참', 'warn'];
  if (out) return [`포탑 ${out}개 멈춤`, 'warn'];
  if (s.type === 'flattop' && !s.home) { const w = hangar(m), up = aloft(s); return Math.abs(listOf(m)) > WINGS.tilt || waterIn(m) > .35 ? ['기울어 못 띄움', 'bad'] : up || w.wave ? [`공격 중인 함재기 ${up}대`, 'good'] : [`함재기 ${w.ready}/${wingsOf(s.team).most}대 준비`, w.ready ? 'good' : 'warn']; }
  if (s.home) return ['돌아가는 중', ''];
  if (s.siege) return ['시설 포격 중', ''];
  if (s.target) return ['공격 중', ''];
  if (s.state === 'move') return ['항해 중', ''];
  const at = POINTS.find(p => (p.owner !== me || p.hold < 1) && standsAt(s, p));
  if (at) return at.fight ? ['거점 쟁탈 중', 'warn'] : ['점령 중', ''];
  if (SHIPS[s.type].tubes) return q.load > 0 ? [`장전 중 ${Math.ceil(q.load)}초`, ''] : ['어뢰 준비됨', 'good'];
  return h < .4 ? ['파손 심함', 'bad'] : h < .75 ? ['파손됨', 'warn'] : ['정상', 'good'];
}
