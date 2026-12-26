// What the player has to do in a chapter, in words. A chapter gives only its own first sentence (todo); the rules follow from its numbers, so the two never disagree.
'use strict';
const GROUND_TIPS = { // one hint for each battlefield
  '강변 마을': '차량은 다리로만 건너고, 보병은 여울에서 느려집니다', '시가지 교차로': '건물에 들어간 분대는 창가에서 거점을 점령합니다', '얼어붙은 숲': '포탄이 떨어지면 얼음이 깨져 길이 끊깁니다', '사막 오아시스': '모래폭풍이 불면 시야가 절반으로 줄어듭니다',
  '가을 산울타리': '산울타리가 시야와 총알을 막습니다. 전차나 포탄으로 길을 낼 수 있습니다', '운하 항구': '★은 모두 두 운하 사이의 부두에 있습니다. 다리와 나루를 먼저 잡으세요', '진흙 참호선': '참호 안은 어느 쪽에서 쏴도 강한 엄폐입니다. 바짝 붙어야 몰아낼 수 있습니다', '끝없는 벌판': '숨을 곳이 없습니다. 모래주머니를 쌓거나 전차 뒤에 붙으세요',
  '정부청사': '닫힌 문은 시야와 총알을 막습니다. 진지 버튼의 <b>폭약</b>으로 벽을 뚫고 옆에서 칠 수 있습니다', '지하철역': '긴 승강장은 기관총의 길입니다. 멈춘 <b>열차 칸</b>을 지나거나 직원실 벽을 <b>폭약</b>으로 뚫어 돌아가세요', '도서관': '서가 사이는 좁습니다. <b>폭약</b>으로 벽을 뚫으면 기다리는 총구를 피할 수 있습니다', '차량기지': '긴 선로는 기관총의 길입니다. 정비 구덩이와 멈춘 기관차로 몸을 숨기세요',
  '철교': '강은 철교와 모래섬으로 건넙니다. 철길 위에 오래 서 있지 마세요', '전차 공장': '가운데 공장을 차지하고 있으면 몇 분마다 <b>완성된 전차</b>가 나옵니다. 적이 차지해도 마찬가지입니다', '구름 고개': '<b>높은 땅</b>에서는 더 멀리 보이고 더 잘 맞습니다. 비탈길로만 올라갈 수 있습니다', '갈대 습지': '차량은 둑길로만 다닙니다. 갈대밭에 가만히 숨은 보병은 잘 보이지 않습니다',
  '저유소': '기름 탱크 옆에 서지 마세요. 하나가 터지면 잇달아 터집니다', '무명 고지': '<b>높은 곳</b>에 선 쪽이 더 멀리 보고 더 잘 맞힙니다. 양옆 능선을 먼저 잡으세요', '수도원 언덕': '비탈의 <b>돌담</b>은 층층이 엄폐가 됩니다. 담에서 담으로 옮겨 가며 오르세요', '북쪽 곶': '절벽 사이의 <b>자갈밭 세 곳</b>으로만 올라갈 수 있습니다',
  '바위 해협': '옆으로 서야 포를 모두 쏩니다. <b>지원 버튼의 어뢰 발사</b>로 고른 곳에 어뢰를 쏩니다', '얼음 바다': '<b>순양함</b>은 두꺼운 얼음을 깨고 길을 냅니다. 작은 배는 그 길을 따라가거나 돌아가야 합니다',
};
const SKY_TIPS = { night: '밤에는 가까이 가야 적이 보입니다. 총을 쏘면 멀리서도 들킵니다', mist: '안개가 짙어 서로 가까이 가야 보입니다', blizzard: '눈보라 속에서는 걸음이 느리고 멀리 보이지 않습니다', storm: '뇌우 때문에 시야가 짧습니다. 번개가 치면 잠깐 환해집니다' };
function chapterGoals(ch) {
  const at = groundOf(ch), sea = at.naval && !at.beach, [own, foe] = ch.score || [MATCH.score, MATCH.score], both = own === foe ? `양쪽 모두 <b>${own}점</b>` : `아군 <b>${own}점</b>, 적 <b>${foe}점</b>`, out = ch.todo ? [ch.todo] : [];
  if (TASK_KINDS.includes(ch.mission)) out.push(...taskGoals(ch.mission, ch.task, at));
  else if (ch.mission) out.push(...MISSIONS[ch.mission].goals);
  else if (ch.until) out.push(`<b>${taskMinutes(ch.until)}</b> 동안 버티면 이깁니다`, `★을 ${sea ? '적보다 적게 차지하거나 배를 잃으면' : '적보다 적게 차지하면'} 아군 점수가 줄어듭니다. <b>0점이 되면 집니다</b>`);
  else out.push(`★을 ${sea ? '적보다 많이 차지하거나 적의 배를 격침해' : '적보다 많이 차지해'} 적 점수를 먼저 0으로 만드세요. ${both}입니다`);
  if (ch.starved) out.push('<b>보급이 끊겼습니다.</b> 인력과 연료가 들어오지 않아 분대를 더 부르거나 잃은 병사를 보충할 수 없습니다');
  if (ch.sink) out.push('적 <b>항공모함</b>을 가라앉히면 바로 이깁니다');
  if (ch.guard) out.push('첫째 분대가 맡는 <b>항공모함</b>이 가라앉으면 <b>집니다</b>. 뒤쪽에 두고, 다치면 항구로 돌려보내 고치세요');
  if (ch.ships?.includes('flattop')) out.push('항공모함은 비행기로 싸웁니다. <b>지원 버튼의 함재기 출격</b>으로 비행기를 보낼 곳을 고르세요');
  if (sea) out.push('고른 분대가 한 척씩 맡습니다. 다친 배는 항구에서 고치고, 배를 잃어도 분대는 구조됩니다');
  if (at.beach) out.push('고른 분대가 <b>상륙정</b>을 한 척씩 타고 옵니다. 상륙정을 골라 땅을 누르면 그곳에 내립니다', '해변의 <b>토치카</b>와 바위 위의 <b>포대</b>는 함포로 먼저 때리세요');
  const sky = (ch.sky.night && SKY_TIPS.night) || SKY_TIPS[ch.sky.fall], tip = GROUND_TIPS[at.name] || at.hint; // the newer battlefields bring their own
  if (tip && out.length < 5) out.push(tip);
  if (sky && !at.indoor && out.length < 5) out.push(sky);
  return out;
}
const chapterKind = ch => ch.sink || ch.guard ? '항공모함' : groundOf(ch).beach ? '상륙' : groundOf(ch).naval ? '해상전' : ch.mission === 'deed' ? DEEDS[ch.task.deed || 'blow'].title : ch.mission ? MISSIONS[ch.mission].tag : ch.until ? '버티기' : groundOf(ch).high ? '고지전' : groundOf(ch).indoor ? '실내전' : '점수 싸움'; // one word for the list
