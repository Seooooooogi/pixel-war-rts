// The landing between friends: one side comes from the sea, the other holds the shore (landing.js). It is a sea battle of the online room, on the one sea whose sides are not alike.
//   #landside   on the page of whoever made the room: who lands. By turns: lots for the first match, then the other way round with every rematch, as sides always change
//   pick        the last thing in it is { beach }, so that the friend's page can say which side is coming
// Loaded after online.js.
'use strict';
const beachPage = () => duelKind() === 'naval' && !!seaPicked().beach;
const landPick = () => $('landside').querySelector('input:checked').value; // 'turn', '0' or '1'
function landSide() { return beachPage() && landPick() !== 'turn' ? +landPick() : undefined; } // from newMatch() in online.js: the side of whoever made the room, where it is not left to turns
const landWish = () => beachPage() ? { beach: landPick() === 'turn' ? 'turn' : +landPick() } : null; // from greet() in online.js
function landWord(pick) { // from show() in online.js: for the page that joined
  const wish = Array.isArray(pick) && SEAS[pick[0]]?.beach && pick.find(o => o && typeof o === 'object' && 'beach' in o)?.beach;
  return wish === 0 ? ' 우리는 해안을 지킵니다.' : wish === 1 ? ' 우리는 바다에서 상륙합니다.' : wish === 'turn' ? ' 상륙과 수비는 판마다 번갈아 맡습니다.' : '';
}
const landHello = () => chart.beach ? me ? '해안을 지키세요. 대포와 전차, 바주카가 배를 막습니다' : '상륙정을 골라 해변을 누르세요. ★을 빼앗을 때까지 아군 점수가 줄어듭니다' : ''; // from prepare() in online.js
BEACHHEAD.duelStory = '한 사람은 바다에서 상륙하고, 한 사람은 해안을 지킵니다. 상륙하는 쪽은 배와 상륙정으로 해변의 ★과 마을을 빼앗고, 지키는 쪽은 토치카와 포대, 대전차포로 막아 냅니다.'; // read by stages.js
{
  const kind = DUEL_KINDS.naval, start = kind.begin;
  kind.fits = key => typeof key === 'string' && Object.hasOwn(SEAS, key);
  kind.ground = () => seaPicked();
  kind.begin = match => { start(match); bigLate('flattop'); if (chart.beach) battle.record.name = '온라인 상륙작전'; }; // bigLate: made when first asked for, and the two screens ask at different times
  const show = () => { document.body.classList.toggle('duelbeach', beachPage()); };
  $('duelkind').addEventListener('change', show); $('seas').addEventListener('change', show); $('mode').addEventListener('change', show); addEventListener('mapchosen', show); show();
}
