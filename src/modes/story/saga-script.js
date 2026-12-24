// The story: who is in it, what is said, and what each of its battles is made of. Only text and numbers; the rules are in saga.js, the screens in sagascreen.js.
// A line is [who, text] or [who, text, point]: the camera goes to that point of the map (index in POINTS). Without a name it is told by nobody in particular.
// A line may also be a function of the company, which gives a line or nothing: past losses are remembered that way. See `past` in saga.js for what it is given.
'use strict';
const SAGA_NAME = '돌아가는 길';
const CAST = {
  marten: { name: '마르텐 중사', role: '1분대장' }, jonas: { name: '요나스 이병', role: '통신병' }, bor: { name: '보르 상병', role: '기관총 사수' },
  irena: { name: '이레나', role: '저격수' }, greta: { name: '그레타 하사', role: '전차장' }, halen: { name: '할렌 대령', role: '연대장' }, remer: { name: '레머 대령', role: '적 지휘관' }, ines: { name: '이네스 함장', role: '호위 함대' },
};
// those the story cannot do without. If the whole squad falls, its leader comes back with new men and without the rank
const HEROES = {
  marten: { type: 'rifle', name: '마르텐 분대' }, bor: { type: 'mg', name: '보르 기관총반' }, irena: { type: 'sniper', name: '저격수 이레나' }, greta: { type: 'tank', name: '전차 늙은 곰' },
};
// everyone else gets the name of a leader, and never comes back
const LEADERS = ['오토', '하네스', '루카', '에밀', '클라라', '파울', '니나', '빌렘', '토마', '안톤', '헬가', '미하엘', '로자', '카스퍼', '리제', '다비트', '펠릭스', '마그다', '율리안', '테오', '베라', '콘라트', '에리카', '막스', '한나', '시몬', '야나', '루돌프', '이다', '발터', '소피', '구스타프', '레아', '프란츠', '엘제', '게오르크', '마르타', '닐스', '아그네스', '하인리히'];

// map: index in MAPS or the name of the map, or a sea in SEAS ('naval', 'icesea'); there ships: what the picked squads sail in, in that order. added: a chapter that came later, see placeNow() in saga.js; new ones between the others need it. mission: a name in MISSIONS, or an ordinary battle with score to begin with. until: seconds to hold out; lasting that long wins.
// aim, pay: times the enemy's own. route: the way of a convoy on another map than its own. slots: how many squads go in at the start. foes: what the enemy has besides two rifle squads. own: points held at the start, [side, points].
// lend: squads besides those the player picks; they stay with the company if they live. join: who comes to the company before this battle, a name in HEROES or [type, leader].
// plain: the map's own rules (trains, tanks from the factory, oil that burns) are off in a mission.
// forces, spots: who stands where in a mission that is fought on another map than its own, as in MISSION_FORCES and MISSION.rescue.spots.
// away: heroes who are elsewhere this time. acts: once each, at a time or when something is so; say: words over the radio, send: [side, type], stock: manpower and fuel for the player
const CHAPTERS = [
  { id: 'bridge1', title: '다리 앞에서', when: '초가을, 린덴 마을', map: 0, sky: { night: false, fall: 'clear' }, until: 420, score: [200, 300], aim: .97, pay: .92, slots: 2, foes: [], join: ['marten', ['rifle', '오토']],
    goals: ['<b>7분</b> 동안 버티면 이깁니다. 피난민이 다리를 다 건널 시간입니다', '★을 적보다 적게 쥐면 아군 점수가 줄어듭니다. <b>0점이 되면 집니다</b>', '적 점수를 먼저 0으로 만들어도 이깁니다'],
    intro: [
      ['', '전쟁은 여름이 끝나갈 무렵 국경을 넘어왔다. 제7중대는 열하루를 물러서며 싸웠고, 열이틀째 아침에 강가의 작은 마을에 닿았다.', 0],
      ['marten', '새로 오신 중대장님이십니까. 1분대장 마르텐입니다. 전임 중대장님은 어젯밤에 돌아가셨습니다.', 0],
      ['marten', '남은 건 제 분대와 오토네 분대, 둘뿐입니다. 중대라고 부르기도 부끄럽습니다만, 다들 아직 총은 들 수 있습니다.', 0],
      ['jonas', '통신병 요나스입니다! 저, 이 마을 사람입니다. 저기 굴뚝 보이십니까? 저희 어머니 빵집입니다.', 2],
      ['halen', '연대 본부다. 피난민 수레가 다리로 몰리고 있다. 다 건널 때까지 7분이면 된다. 그 시간만 벌어라.', 5],
      ['remer', '강 건너 부대에 알린다. 나는 레머 대령이다. 수레에는 쏘지 않겠다. 하지만 당신들에게는 쏠 것이다.', 10],
      ['marten', '점잖은 척은. 중대장님, 명령만 내리십시오.', 0],
    ],
    acts: [
      { at: 45, say: [['jonas', '첫 수레가 다리에 올랐습니다. 할머니들이 닭까지 안고 타셨습니다.']] },
      { at: 200, say: [['jonas', '절반쯤 건넜습니다!'], ['marten', '절반이나 남았다는 소리다. 자리 지켜.']] },
      { at: 260, send: [[1, 'assault']], say: [['marten', '돌격대가 옵니다. 가까이 붙기 전에 쏴야 합니다.']] },
      { at: 360, say: [['jonas', '마지막 수레입니다. 1분만 더요!']] },
    ],
    outro: [
      ['jonas', '다 건넜습니다. 그런데... 어머니가 안 타셨습니다.', 2],
      ['', '빵집 문 앞에서 요나스의 어머니는 앞치마에 손을 닦고, 아들에게 열쇠를 쥐여 주었다.', 2],
      ['jonas', '화덕을 꺼뜨릴 수 없다고 하십니다. 돌아와서 문을 열라고요. 저더러요.', 2],
      ['halen', '잘 버텼다. 이제 중대도 물러난다. 강 이쪽은 포기한다.', 0],
      ['marten', '열쇠 잘 간수해라, 요나스. 그걸 쓸 날까지는 죽지도 못하게 됐다.', 0],
    ] },
  { id: 'town', title: '불 꺼진 거리', when: '늦가을, 벨하임 시', map: 1, mission: 'convoy', sky: { night: false, fall: 'rain' }, aim: .76, pay: .44, slots: 4, foes: [], join: ['bor'],
    intro: [
      ['', '두 달 뒤, 벨하임은 불이 모두 꺼져 있었다. 후퇴하는 군대의 맨 끝에서 제7중대는 다른 부대가 두고 간 것들을 주워 가며 걸었다.', 0],
      ['bor', '저기요, 자리 하나 있습니까? 기관총도 있고 사수도 있는데 중대가 없어졌습니다.', 0],
      ['marten', '이름.', 0],
      ['bor', '보르 상병입니다. 잘하는 건 사격이고, 못하는 건 굶는 겁니다.', 0],
      ['greta', '그쪽 보병! 전차장 그레타다. 내 "늙은 곰"은 포가 나갔고, 뒤의 녀석은 부상병을 싣고 있어. 걷는 속도밖에 못 내.', 2],
      ['greta', '시내만 빠져나가면 정비창이 있다. 거기까지만 옆에 있어 줘. 고치기만 하면 이 빚은 갚는다.', 9],
      ['halen', '거리마다 적의 대전차포가 숨어 있을 거다. 한 대라도 좋으니 데려와라.', 5],
    ],
    acts: [
      { at: 40, say: [['greta', '시동 걸었다. 앞을 부탁해.']] },
      { at: 150, stock: [120, 25], say: [['greta', '부상병들이 가진 탄약과 연료를 내놨다. 그쪽이 써.']] },
      { when: () => battle.mission.done > battle.mission.whole * .4, say: [['bor', '이 거리에 유명한 빵집이 있었답니다. 지금은 밀가루 냄새도 안 나네요.'], ['jonas', '저희 집이 더 맛있습니다.']] },
      { when: () => battle.mission.done > battle.mission.whole * .75, say: [['greta', '정비창 굴뚝이 보인다! 조금만 더!']] },
      { when: () => missionCars().length === 1, say: [['greta', '한 대가 멈췄다... 부상병은 옮겨 태웠어. 계속 가자.']] },
    ],
    outro: [
      ['greta', '빚졌네. "늙은 곰"은 겨울을 여기서 나야겠지만, 봄이든 여름이든 꼭 찾아간다.', 9],
      ['bor', '저도 이제 이 중대 소속인 겁니까?', 9],
      ['marten', '밥그릇 챙겼으면 소속이다.', 9],
      ['halen', '잘했다. 미안하지만 한 군데가 더 남았다. 청사에 아직 불이 켜져 있다.', 5],
    ] },
  { id: 'office', added: true, title: '빈 서랍', when: '첫눈 오는 밤, 벨하임 청사', map: 8, sky: { night: false, fall: 'clear' }, until: 360, score: [195, 300], aim: 1.25, pay: 1.1, slots: 3, foes: ['assault'],
    goals: ['<b>6분</b> 동안 버티면 이깁니다. 문서보관소의 명부를 모두 태울 시간입니다', '★을 적보다 적게 쥐면 아군 점수가 줄어듭니다. <b>0점이 되면 집니다</b>', '닫힌 문은 시야와 총알을 막습니다. 진지 단추의 <b>폭약</b>으로 벽을 뚫고 옆에서 칠 수도 있습니다'],
    intro: [
      ['', '도시가 넘어가기 직전, 청사 창문 하나에만 불이 켜져 있었다. 기록원 한 사람이 난로 앞에서 종이를 태우고 있었다.', 6],
      ['halen', '청사에 시민 명부가 남아 있다. 누가 어디 살고 누구의 자식인지 다 적힌 책이다. 적의 손에 들어가면 사람을 잡아가는 목록이 된다.', 6],
      ['bor', '몇 권입니까?', 0],
      ['', '기록원은 양팔을 벌려 보였다. 벽 하나가 전부 명부였다.', 6],
      ['marten', '복도가 길고 방이 많습니다. 기관총은 복도 끝에, 나머지는 문 뒤에 세우겠습니다. 6분만 버티면 됩니다.', 5],
      ['greta', '정비창이다. 전화선이 아직 살아 있어서 걸었어. 곰은 계단을 못 올라가니까 말로만 도울게. 꼭 나와.', 0],
    ],
    acts: [
      { at: 50, say: [['jonas', '첫 책장이 비었습니다. 난로가 시뻘겋습니다.']] },
      { at: 150, say: [['marten', '벽 너머에서 긁는 소리가 납니다. 폭약일지 모릅니다. 벽에서 떨어지십시오.']] },
      { at: 200, send: [[1, 'assault'], [1, 'rifle']], say: [['bor', '또 올라옵니다! 이 사람들은 문을 두드릴 줄 모르나 봅니다.']] },
      { at: 300, say: [['jonas', '마지막 책장입니다. 린덴 마을 칸이... 여기 있었네요.'], ['marten', '넣어라, 요나스. 네 이름부터.']] },
    ],
    outro: [
      ['', '요나스는 자기 이름이 적힌 장을 맨 마지막에 넣었다. 어머니 이름이 먼저 타고, 그다음이 그였다.', 6],
      ['jonas', '빈 서랍에 쪽지를 하나 두고 왔습니다. 고생해서 올라온 사람들이 서운할까 봐요.', 6],
      ['marten', '뭐라고 썼는데.', 0],
      ['jonas', '"수고하셨습니다"라고요.', 0],
      ['', '그날 밤 벨하임이 함락되었다. 첫눈은 재와 섞여서 내렸다.', 5],
    ] },
  { id: 'forest', title: '흰 숲', when: '한겨울, 노른 숲', map: 2, mission: 'hold', sky: { night: false, fall: 'clear' }, aim: 1.02, pay: .64, slots: 5, foes: [], join: ['irena'],
    intro: [
      ['', '겨울 숲에서 연대는 포위되었다. 얼어붙은 호수 한가운데 섬이 남은 유일한 길목이었다.', 5],
      ['irena', '그 자리에서 불 피우면 죽어요. 연기가 산 너머에서도 보여요.', 0],
      ['marten', '손 들어. 누구냐.', 0],
      ['irena', '이레나. 이 숲에서 사냥해요. 했어요. 저 사람들이 오두막을 태우기 전까지는.', 4],
      ['irena', '총은 내 거고, 눈은 당신들보다 좋아요. 쓸 거예요, 말 거예요?', 0],
      ['halen', '지원군이 오고 있다. 8분만 섬을 지켜라. 섬이 넘어가면 연대가 통째로 갇힌다.', 5],
      c => c.fallen.length ? ['bor', `${c.fallen.at(-1).name}도 이 눈을 봤으면 좋아했을 텐데요. 자, 다들 손가락 얼지 않게 움직입시다.`, 0] : ['bor', '아직 아무도 안 잃었습니다. 이 기록, 오늘도 이어 갑시다.', 0],
    ],
    acts: [
      { at: 100, say: [['irena', '바람이 바뀌었어요. 다음은 북쪽에서 올 거예요.']] },
      { at: 270, say: [['jonas', '엔진 소리입니다. 전차가 얼음 위로 옵니다!'], ['marten', '얼음은 버틸 거다. 우리도 버틴다.']] },
      { at: 400, say: [['halen', '지원군이 숲에 들어섰다. 조금만 더 버텨라.']] },
    ],
    outro: [
      ['jonas', '나팔 소리입니다! 우리 쪽 나팔입니다!', 0],
      ['', '봄이 오기 전에 적의 진격이 멈췄다. 전선은 진흙 속에 그대로 얼어붙었다.', 5],
      ['remer', '숲의 부대에 전한다. 섬에 남은 우리 부상병을 치료해 주었다고 들었다. 기억해 두겠다.', 10],
      ['irena', '봄까지만 있을게요. 어차피 돌아갈 집도 없고.', 0],
      ['bor', '다들 그렇게 말하고 남더라고요.', 0],
    ] },
  { id: 'trench', title: '진흙의 봄', when: '이른 봄, 까마귀 언덕', map: 6, sky: { night: false, fall: 'rain' }, score: [220, 220], aim: .84, pay: .8, slots: 4, foes: ['mg', 'rifle', 'assault'],
    goals: ['★을 적보다 많이 쥐어 적 점수를 먼저 0으로 만드세요. 양쪽 모두 <b>220점</b>입니다', '참호 안은 어느 쪽에서 쏴도 강한 엄폐입니다. 바짝 붙어야 몰아낼 수 있습니다'],
    intro: [
      ['', '석 달 동안 전선은 삽 한 자루만큼 움직였다. 비가 오면 참호가 강이 되었고, 해가 나면 저격수가 깨어났다.', 0],
      ['jonas', '수첩이 젖어서 이제 글씨가 안 써집니다. 어머니께 보낼 편지도 석 달째 여기 그대로 있습니다.', 2],
      ['halen', '오늘 새벽 전 전선이 앞으로 나간다. 물러서지 않고 나아가는 건 이 전쟁에서 처음이다.', 5],
      c => c.best ? ['marten', `${josa(c.best.name, '이', '가')} 앞장서겠답니다. 이제 신병 소리는 못 하겠습니다.`, 0] : ['marten', '다들 겁먹었습니다. 저도 그렇고요. 그래도 나갈 겁니다.', 0],
      ['bor', '까마귀 언덕에 올라가면 냄새나 좀 덜하겠죠.', 4],
    ],
    acts: [
      { when: () => starsOf(0) > 0, say: [['jonas', '우리가... 앞으로 왔습니다. 정말로 앞으로 왔습니다!']] },
      { at: 240, send: [[1, 'mortar']], say: [['marten', '적 박격포입니다. 한자리에 오래 있지 마십시오.']] },
      { when: () => score[1] < 90, say: [['remer', '언덕에서 물러난다. 부상자부터 데려가라.'], ['irena', '저 목소리, 숲에서 들은 그 사람이에요.']] },
    ],
    outro: [
      ['', '까마귀 언덕에서 처음으로 동쪽이 보였다. 떠나온 쪽이었다.', 4],
      ['jonas', '저 안개 너머가 벨하임이고, 그 너머가 강입니다. 그 너머가 린덴이고요.', 4],
      ['marten', '멀다. 그래도 이제 방향은 맞다.', 4],
    ] },
  { id: 'strait', added: true, title: '흰 배', when: '초여름 새벽, 바위 해협', map: 'naval', sky: { night: false, fall: 'clear' }, score: [240, 240], aim: .96, pay: .96, slots: 4, ships: ['cruiser', 'destroyer', 'destroyer', 'boat'], foes: ['cruiser', 'boat'],
    goals: ['해협의 ★을 적보다 많이 쥐어 적 점수를 먼저 0으로 만드세요. 양쪽 모두 <b>240점</b>이고, <b>배를 격침하면 크게 줄어듭니다</b>', '고른 분대가 한 척씩 맡습니다. 옆으로 서야 포를 모두 쏘고, <b>지원 단추의 어뢰 발사</b>로 고른 곳에 어뢰를 쏩니다', '다친 배는 항구로 돌아가면 고쳐집니다. 배를 잃어도 분대는 구조됩니다', '<b>6분</b> 안에 이기느냐에 따라 다음 장이 달라집니다'],
    intro: [
      ['', '앞으로 나아가는 군대는 물러서는 군대보다 더 많이 먹었다. 연료도 빵도 배로 와야 했고, 배가 오려면 바위 해협을 지나야 했다.', 5],
      ['ines', '호위 함대의 이네스 함장이에요. 배는 있는데 포수가 모자라요. 제7중대가 총을 좀 쏜다면서요?', 0],
      ['marten', '저희는 보병입니다. 절반은 헤엄도 못 칩니다.', 0],
      ['ines', '헤엄칠 일이 없게 하면 되죠. 키는 우리가 잡을 테니 당신들은 쏘기만 해요.', 0],
      ['bor', '중대장님, 배에서는 밥이 하루 세 번 나온답니다. 저는 찬성입니다.', 0],
      ['irena', '바다에는 숨을 나무가 없네요. 대신 바위가 있어요.', 5],
      ['halen', '해협이 열리면 다음은 자렌 항구다. 보급선 열두 척이 자네들 뒤에 서 있다.', 5],
    ],
    acts: [
      { at: 60, say: [['jonas', '함장님, 저 하얀 거품 줄은 뭡니까?'], ['ines', '어뢰요! 뱃머리를 돌려요!']] },
      { at: 150, say: [['remer', '제7중대. 흰 배 한 척이 북쪽으로 지나간다. 부상병 삼백 명이 타고 있다. 실은 것은 붕대뿐이다.'], ['marten', '모든 포, 흰 배에서 돌려. 저건 우리 싸움이 아니다.'], ['ines', '들었죠? 흰 배는 보냅니다.']] },
      { when: () => sea().sunk[0] >= 3, say: [['bor', '세 척째입니다! 대전차포보다 큰 걸 쏘니까 기분이 이상합니다.']] },
      { at: 300, stock: [120, 25], say: [['halen', '뒤의 보급선이 연료를 나눠 주겠다고 한다.']] },
    ],
    outro: [
      ['ines', '해협이 열렸어요. 물에 빠진 사람은 다 건졌고요. 이쪽저쪽 합쳐서 백마흔 명.', 5],
      ['', '건져 올린 적의 수병들이 갑판에서 담요를 두르고 떨었다. 보르가 말없이 자기 수프를 내밀었다.', 0],
      ['irena', '흰 배는 갔어요. 수평선까지 봤어요. 아무도 안 쐈어요.', 7],
      ['ines', '육지가 싫어지면 와요. 자리는 비워 둘 테니까.', 0],
      ['bor', '밥이 세 번이었는데...', 0],
    ] },
  { id: 'port', title: '항구의 등불', when: '초여름 밤, 자렌 항구', map: 5, sky: { night: true, fall: 'clear' }, score: [240, 240], aim: 1.07, pay: 1.09, slots: 4, foes: ['mg', 'assault', 'rifle'], own: [[1, 5]],
    goals: ['★ 세 곳이 모두 두 운하 사이의 부두에 있습니다. 적보다 많이 쥐어 적 점수를 먼저 0으로 만드세요. 양쪽 모두 <b>240점</b>입니다', '적이 <b>중앙 부두</b>를 이미 쥐고 있습니다', '밤에는 가까이 가야 적이 보입니다. 총을 쏘면 멀리서도 들킵니다'],
    intro: [
      ['', '해협은 열렸지만 배를 댈 곳이 없었다. 보급선 열두 척이 불을 끄고 항구 밖에서 기다렸다. 제7중대는 다시 땅을 밟았다.', 0],
      ['halen', '적이 자렌 항구를 불태우고 떠날 준비를 하고 있다. 날이 밝기 전에 부두를 빼앗아라.', 5],
      ['irena', '밤은 나한테 맡겨요. 등불을 등지고 서는 사람부터 보일 테니까.', 4],
      ['bor', '첫 배에 커피가 실려 있답니다. 중대장님, 이건 꼭 이겨야 합니다.', 5],
      c => c.hurt.includes('marten') ? ['marten', '붕대는 풀었습니다. 분대원은 다 새 얼굴이지만, 하루면 이름은 다 외웁니다.', 0] : ['marten', '다리 여섯 개 중에 둘만 잡으면 됩니다. 나머지는 적에게 걱정하라고 하죠.', 2],
    ],
    acts: [
      { at: 60, say: [['jonas', '부두 끝에 등불이 하나 켜졌습니다. 항구 사람들이 길을 비춰 주고 있습니다.']] },
      { when: () => POINTS[5].owner === 0, say: [['bor', '중앙 부두 확보! 커피 냄새가 나는 것 같은데요.']] },
      { at: 300, stock: [120, 25], say: [['halen', '먼저 닿은 배에서 보급품을 내렸다. 아껴 쓰지 마라.']] },
    ],
    outro: [
      ['', '아침에 첫 배가 들어왔다. 커피는 없었다. 대신 우편 자루가 있었다.', 5],
      ['jonas', '어머니 편지입니다. 다섯 달 전 겁니다. 화덕은 아직 안 꺼졌고, 적군 장교가 빵값을 꼬박꼬박 낸답니다.', 5],
      ['marten', '장교 이름은 안 적혔고?', 5],
      ['jonas', '적혀 있습니다. 레머라고요.', 5],
    ] },
  { id: 'plain', title: '벌판의 여름', when: '한여름, 끝없는 벌판', map: 7, sky: { night: false, fall: 'clear' }, score: [240, 240], aim: .95, pay: .92, slots: 5, foes: ['rifle', 'at', 'tank'], join: ['greta'],
    goals: ['★을 적보다 많이 쥐어 적 점수를 먼저 0으로 만드세요. 양쪽 모두 <b>240점</b>입니다', '숨을 곳이 전혀 없습니다. 모래주머니를 쌓거나 전차 뒤에 붙으세요', '적도 처음부터 전차를 가지고 있습니다. 대전차포나 로켓조를 준비하세요'],
    intro: [
      ['', '벌판에는 나무도 담도 없었다. 밀은 아무도 베지 않아 허리까지 자라 있었다.', 5],
      ['greta', '거기 보병! 자리 하나 있나?', 0],
      ['bor', '그레타 하사님! 늙은 곰이 아직 살아 있습니까?', 0],
      ['greta', '포도 새로 달았고 성질도 새로 났지. 말했잖아, 빚은 갚는다고.', 0],
      ['halen', '적의 전차가 벌판을 건너오고 있다. 여기서 막으면 가을에는 강을 볼 수 있다.', 8],
      ['marten', '다들 들었지. 전차 뒤에 붙어 걷고, 멈추면 땅부터 파라.', 0],
    ],
    acts: [
      { at: 30, say: [['greta', '늙은 곰, 앞으로.']] },
      { at: 270, send: [[1, 'tank']], say: [['jonas', '지평선에 먼지가 하나 더 보입니다!'], ['greta', '하나쯤은 남겨 줘야 재미있지. 옆구리를 노려.']] },
      { when: () => score[1] < 100, say: [['marten', '적이 물러섭니다. 밀밭 너머로 물러섭니다!']] },
    ],
    outro: [
      ['', '싸움이 끝난 벌판에서 병사들은 총을 내려놓고 하루 동안 밀을 베었다. 아무도 명령하지 않은 일이었다.', 5],
      ['bor', '이 정도면 빵이 몇 개나 나올까요?', 5],
      ['jonas', '어머니라면 천 개요. 저라면... 칠백 개쯤.', 5],
      c => c.fallen.length > 2 ? ['marten', `벌써 ${c.fallen.length}개 분대입니다. 이름은 제가 다 적어 두었습니다. 돌아가면 읽어 줄 겁니다.`, 5] : ['marten', '웃어라, 다들. 웃을 수 있을 때.', 5],
    ] },
  { id: 'station', added: true, title: '땅 밑의 도시', when: '늦여름, 벨하임 지하철역', map: 9, sky: { night: false, fall: 'clear' }, score: [230, 230], aim: .9, pay: .84, slots: 4, foes: ['mg', 'assault'], own: [[1, 5]],
    goals: ['★을 적보다 많이 쥐어 적 점수를 먼저 0으로 만드세요. 양쪽 모두 <b>230점</b>입니다', '긴 승강장은 기관총의 길입니다. 멈춘 <b>열차 칸</b>을 지나거나 직원실 벽을 <b>폭약</b>으로 뚫어 돌아가세요', '전차와 포는 계단을 내려가지 못합니다. 그레타의 전차는 위에서 기다립니다'],
    intro: [
      ['', '벨하임은 다시 불이 꺼져 있었다. 폭격을 피한 사람들은 여름 내내 지하철역에서 살았고, 적의 마지막 부대도 그 밑에 있었다.', 0],
      ['jonas', '시민들은 어제 다 올라왔답니다. 누가 벽에 분필로 나가는 길을 그려 줬다고 합니다. 저쪽 군인이요.', 6],
      ['greta', '곰은 이번에도 계단에서 진다. 출구는 내가 막고 있을게. 정비창에 들러 볼 겸.', 0],
      ['irena', '불빛이 없는 데서는 소리가 먼저 와요. 열차 안에 사람이 있어요.', 5],
      ['halen', '역을 쥐면 도시를 쥔다. 적은 터널에 물을 채울 수도 있다. 서둘러라.', 4],
      ['bor', '물이요? 저번에는 바다였는데 이번에는 지하에서 빠지라고요?', 0],
    ],
    acts: [
      { at: 70, say: [['jonas', '여기 벽에도 화살표가 있습니다. "출구는 왼쪽. 계단 조심." 글씨가 꼭 선생님 글씨입니다.']] },
      { when: () => POINTS[4].owner === 0, say: [['marten', '관제실이다. 수문 손잡이가... 누가 일부러 부러뜨려 놨습니다. 물은 안 옵니다.']] },
      { at: 260, send: [[1, 'assault'], [1, 'mg']], say: [['irena', '터널 끝에서 발소리요. 많아요.'], ['marten', '열차 칸에 붙어라. 승강장 한가운데 서지 말고!']] },
      { when: () => score[1] < 80, say: [['remer', '역을 비워라. 마지막 열차는 이미 떠났다.']] },
    ],
    outro: [
      ['', '승강장 등이 하나씩 켜졌다. 누군가 매표소 창구에 앉아 보더니, 표를 한 장씩 끊어 주기 시작했다.', 6],
      ['jonas', '린덴까지 한 장이요. 편도로요.', 6],
      ['marten', '선로가 끊겼다. 걸어가야 된다.', 6],
      ['jonas', '압니다. 그래도 가지고 있으려고요. 열쇠 옆에.', 6],
      ['', '벽의 화살표는 아무도 지우지 않았다. 지금도 남아 있다고 한다.', 5],
    ] },
  { id: 'hedges', title: '산울타리 너머', when: '다시 가을, 린덴 가는 길', map: 4, sky: { night: false, fall: 'mist' }, score: [260, 260], aim: .99, pay: .98, slots: 5, foes: ['rifle', 'mg', 'assault'],
    goals: ['★을 적보다 많이 쥐어 적 점수를 먼저 0으로 만드세요. 양쪽 모두 <b>260점</b>입니다', '산울타리가 시야와 총알을 막습니다. 전차나 포탄으로 길을 낼 수 있습니다', '안개가 짙어 서로 가까이 가야 보입니다'],
    intro: [
      ['', '떠난 지 꼭 한 해가 되었다. 길 양쪽의 산울타리가 붉게 물들어 있었다.', 0],
      ['jonas', '이 길 압니다. 밀가루 자루를 싣고 매주 다니던 길입니다. 저 농장 주인은 셈이 짰습니다.', 5],
      ['irena', '안개 속에 사람이 많아요. 울타리마다 숨을 참고 있어요.', 5],
      ['halen', '여기가 강 앞의 마지막 방어선이다. 뚫으면 린덴이다.', 10],
      c => c.path?.[4] === 'b' && ['marten', '숲에서 나온 분대가 앞장서겠답니다. 두드리는 소리만 듣고도 길을 찾는 사람들이라, 안개쯤은 괜찮답니다.', 0],
      ['greta', '울타리는 내가 열어 줄게. 문은 원래 곰이 여는 거야.', 0],
      ['marten', '서두르지 마라. 집이 보이면 발이 빨라지고, 발이 빨라지면 죽는다.', 0],
    ],
    acts: [
      { at: 90, say: [['bor', '바로 옆 울타리에서 누가 기침했습니다. 우리 편입니까?'], ['marten', '아니다. 조용히.']] },
      { when: () => starsOf(0) > 1, say: [['jonas', '농장 지붕이 보입니다. 다리까지 이제 한 시간 거리입니다.']] },
      { at: 330, send: [[1, 'tank'], [1, 'rifle']], say: [['remer', '예비대를 보내라. 하루만, 하루만 더 필요하다.'], ['irena', '급한가 봐요, 저 사람.']] },
    ],
    outro: [
      ['', '안개가 걷히자 언덕 아래로 강이 보였다. 다리는 다시 이어져 있었다.', 10],
      ['jonas', '굴뚝에서 연기가 납니다. 중대장님, 연기가 납니다!', 10],
      ['remer', '제7중대. 아직 그 중대장인가? 다리에서 기다리겠다.', 10],
    ] },
  { id: 'bridge2', title: '돌아온 다리', when: '그날 밤, 린덴 마을', map: 0, mission: 'bridge', sky: { night: true, fall: 'clear' }, aim: 1.15, pay: 1.13, slots: 5, foes: ['at', 'assault'],
    intro: [
      ['', '같은 강, 같은 다리였다. 이번에는 건너편에서 온 것이 우리였다.', 5],
      ['marten', '1년 전에는 두 개 분대였습니다. 돌아보십시오, 중대장님. 이제는 중대라고 불러도 되겠습니다.', 0],
      ['jonas', '열쇠, 아직 있습니다.', 0],
      ['remer', '다리에 폭약을 달아 두었다. 하지만 1분 30초 동안 당신들이 다리를 쥐고 있으면, 나는 졌다고 인정하겠다.', 5],
      ['halen', '함정일 수도 있다. 판단은 자네에게 맡긴다.', 5],
      ['irena', '거짓말하는 목소리는 아니에요.', 0],
      ['bor', '빵 냄새 납니다. 이건 진짜예요. 갑시다!', 2],
    ],
    acts: [
      { when: () => battle.mission.done > 1, say: [['jonas', '다리 위입니다! 우리가 다리 위에 있습니다!']] },
      { when: () => battle.mission.done > 35, send: [[1, 'tank'], [1, 'assault'], [1, 'rifle']], say: [['remer', '마지막 예비대다. 이걸로 끝내자, 중대장.'], ['marten', '자리 지켜! 작년처럼! 이번에는 끝까지!']] },
      { when: () => battle.mission.done > 75, say: [['jonas', '15초 남았습니다. 열넷, 열셋...']] },
    ],
    outro: [
      ['remer', '여기까지군. 폭약은 처음부터 터뜨릴 생각이 없었다. 좋은 다리니까.', 5],
      ['remer', '부탁이 하나 있다. 내 부상병들이 수레에 있다.', 8],
      ['marten', '중대장님?', 5],
      ['', '중대장은 고개를 끄덕였다. 수레가 다 건널 때까지 아무도 쏘지 않았다. 7분쯤 걸렸다.', 5],
      ['remer', '이번에는 내가 수레 뒤에서 걷는군. 잘 있게, 제7중대.', 8],
      ['jonas', '문이... 열쇠가 안 돌아갑니다. 녹이 슬어서.', 2],
      ['', '안에서 먼저 문이 열렸다. 밀가루 묻은 앞치마가 보였다.', 2],
      c => ['marten', c.fallen.length ? '빵이 구워지는 동안, 중대장님. 이름을 읽겠습니다.' : '한 분대도 두고 오지 않았습니다. 이런 중대는 처음 봅니다, 중대장님.', 2],
    ] },
];
// All the stories. side: the faction of the company; unit: its name; foes: who speaks as an enemy; face: whose portrait stands for it. The rest is what the screens say of it.
const SAGAS = {
  home: {
    name: SAGA_NAME, side: 'allies', unit: '제7중대', chapters: CHAPTERS, foes: ['remer'], face: 'marten', leaders: LEADERS,
    sub: '제7중대가 떠났던 마을로 돌아가기까지의 한 해', line: '떠난 마을로 돌아가기까지', start: '제7중대의 중대장이 되어 다리 하나를 내주고, 한 해 뒤에 되찾으러 갑니다.',
    blurb: '<b>전투 열네 번으로 이어지는 이야기</b>입니다. 고지와 바다와 지하철역을 지나, 밀려나 떠난 마을로 한 해 만에 돌아갑니다.', first: '첫 전투에서 두 분대를 만납니다.',
    end: { title: '돌아온 사람들', text: '빵집은 이튿날 아침에 문을 열었다. 첫 손님은 기관총 사수였고, 값은 밀가루 한 자루로 치렀다.', back: '린덴에 돌아온 분대', book: '마르텐 중사의 수첩에 적힌 이름', clean: '마르텐 중사의 수첩은 끝까지 비어 있었다.' },
  },
};
