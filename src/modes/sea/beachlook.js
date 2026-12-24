// The landing on the screen: what the attacker can raise, empty boats backing away from the beach, where boats run ashore, and the words. The rules are in landing.js.
'use strict';
const LANDING_BUYS = ['rifle', 'mg', 'assault', 'rocket', 'medic', 'tank'], LANDING_FLEET = [['destroyer', 'KeyZ', 'Z'], ['cruiser', 'KeyC', 'C'], ['battleship', 'KeyG', 'G'], ['flattop', 'KeyY', 'Y']];
{ const noted = landedShip; landedShip = (boat, squad) => { noted(boat, squad); if (picked.delete(boat)) picked.add(squad); }; } // whoever had the boat chosen has the squad chosen
{
  const water = drawSea, name = describeShip;
  drawSea = (left, top) => {
    water(left, top);
    if (!chart.beach) return;
    for (const e of sea().empties || []) if (e.team === me || allSeen() || shownAt(e.x, e.y)) { const p = project(e.x, e.y, 0), f = seaView('lander', flagOf(e.team), e.yaw); drawBody(f, Math.round(p.sx) - left, Math.round(p.sy) - top, p.d); }
    if (me === 0 && !allSeen() && chosen().some(s => s.type === 'lander' || !isShip(s))) for (const [x, y] of chart.sites) for (let k = 0; k < 6.283; k += .16) groundDot(x + Math.cos(k) * LANDING.back, y + Math.sin(k) * LANDING.back, k * 6 % 2 < 1 ? YELLOW : WHITE, left, top); // the landing places, where losses are replaced
  };
  describeShip = s => {
    if (s.type !== 'lander') return name(s);
    return healthOf(s) < .4 ? ['파손 심함', 'bad'] : s.ashore ? ['상륙 중', 'good'] : s.state === 'move' ? ['항해 중', ''] : ['내릴 곳 선택', 'warn'];
  };
}
