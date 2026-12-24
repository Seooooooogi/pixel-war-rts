// The story and the landing: the company comes ashore from landing craft (landing.js), so a member first sits in a boat and then stands on the beach as a squad.
//   a boat that is sunk     the squad is fished out of the water and waits in reserve, so that nobody is lost for good before the ramp goes down
//   squads that are bought  belong to the company as soon as they are ashore, whoever waits in reserve first. The ships are lent
// battle.saga.sent holds [member, boat, 'boat'] until then and [member, squad] afterwards; sagaAfter() in saga.js reads it.
'use strict';
function sagaBoat(m, k) { // from beginSaga()
  const s = raise(0, 'lander', [2, 3.8, 5.6, -4, 7.4][k] ?? 0, true);
  boardBoat(s, m.type); s.member = m; s.name = `${UNITS.lander.name}(${m.name})`;
  battle.saga.sent.push([m.id, s.id, 'boat']);
  const note = battle.report?.squads[s.id]; if (note) note.name = s.name;
}
landedShip = (boat, squad) => { // beachlook.js adds the player's choice to this
  const g = battle.saga;
  if (!g || squad.team) return;
  if (squad.type === 'heavy') { squad.guest = true; return; } // lent, as everywhere
  let m = boat.member;
  if (!m) { m = g.reserve.filter(o => o.type === squad.type).sort((a, b) => sagaWorth(b) - sagaWorth(a))[0] || sagaRecruit(g.company, squad.type); g.reserve = g.reserve.filter(o => o !== m); }
  g.sent = g.sent.filter(e => e[0] !== m.id);
  enlist(squad, m);
};
{
  const plain = stepMatch;
  stepMatch = dt => {
    plain(dt);
    const g = battle.saga;
    if (!g || !chart.beach || battle.over) return;
    for (const e of g.sent) if (e[2] === 'boat' && !squads.some(s => s.id === e[1] && s.men.length)) { e[2] = 'swam'; g.reserve.push(g.company.members.find(m => m.id === e[0])); }
  };
}
function mainland() { // the ground from which the enemy's headquarters can be walked to
  const seen = new Uint8Array(NAV * NAV), list = [cellAt(...freeNear(...BASES[1]))];
  seen[list[0]] = 1;
  for (let k = 0; k < list.length; k++) for (const d of [1, -1, NAV, -NAV]) { const c = list[k] + d; if (nav[c] === 0 && !seen[c]) { seen[c] = 1; list.push(c); } } // the edge of the map is not walkable
  return seen;
}
rampSpot = m => { // nobody is put out on a ledge between rocks and water, from which there is no way on
  const land = mainland();
  for (let r = 1; r < LANDING.reach + 3; r += .5) for (let a = 0; a < 6.28; a += .4) { const x = m.x + Math.cos(m.yaw + a) * r, y = m.y + Math.sin(m.yaw + a) * r; if (land[cellAt(x, y)] && !wetAt(x, y)) return [x, y]; }
  return null;
};
{ const plain = shoreFor; shoreFor = (x, y) => plain(...(chart.gate ? chart.gate(x, y) : [x, y])); } // where there are cliffs, a boat makes for the nearest cove
const landWords = (ch, company) => `상륙정에 태울 분대를 ${ch.slots}개까지 고르세요. 상륙정을 골라 땅을 누르면 그곳에 내립니다. 상륙정이 가라앉아도 분대는 구조되어 예비대로 남고, 같은 병과를 생산하면 다시 옵니다.${company.boss ? ' 지휘관은 함대에서 기다립니다.' : ''}`; // for sagascreen.js
