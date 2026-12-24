// What the player sees of a match with two people on one side (team.js): the number of one's own men, words about sharing, and the page of the room.
// The button about the friend and the signals on the ground are in coopscreen.js, the room in online.js.
'use strict';
const pairWords = () => { // online.js: said when the match begins
  const alone = aloneOn(me), foe = robots[1 - me] ? 'AI를 상대합니다' : '2대2 대전입니다';
  return `${foe}. 우리는 ${me ? '파랑' : '노랑'} 깃발, ${factionOf(me).name}입니다. ${alone ? '혼자 두 사람 몫을 받습니다' : `초록이 ${josa(friendName(), '이', '가')} 이끄는 분대입니다`}`;
};
{
  const panels = refreshPanels, body = document.body.classList;
  let told = null; // the battle whose end has been put into words
  refreshPanels = () => {
    panels();
    body.toggle('pairing', paired());
    if (paired()) $('pop').textContent = `${mine().reduce((n, s) => n + (s.convoy ? 0 : armored(s) ? room(s.type, me) : s.men.length), 0)}/${seatCap(me)}`;
    if (!paired() || !battle.over || $('panel').hidden || told === battle || pages.now() !== 'result') return;
    told = battle;
    if (battle.how === 'quit') $('story').textContent = $('story').textContent.replace(didWin() ? '상대가 대전을 포기했습니다.' : '대전을 포기했습니다.', didWin() ? '상대편이 모두 나갔습니다.' : aloneOn(me) ? '전투에서 나왔습니다.' : '전투에서 나왔습니다. 남은 한편이 이어서 싸웁니다.');
  };
  const NOTES = {
    ally: '친구와 한편이 되어 AI와 싸웁니다. 분대, 인력, 연료, 지휘관은 각자 따로이고 깃발과 점수는 함께 씁니다. 분대는 각자 20명까지입니다.',
    duo: '두 명씩 편을 갈라 싸웁니다. 네 명이면 2대2, 세 명이면 혼자인 편이 두 사람 몫을 받습니다. 한편이어도 분대, 인력, 연료, 지휘관은 각자 따로입니다.',
  };
  const note = () => { $('pairnote').textContent = NOTES[duelKind()] || ''; };
  $('duelkind').addEventListener('change', note); setInterval(note, 500); // on the page that joined nobody presses anything
}
