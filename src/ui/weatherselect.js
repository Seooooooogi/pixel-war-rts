// Choosing day or night and the weather on the start and result screens. The choice is kept in this browser and holds for every kind of match but the first lesson.
'use strict';
{
  const KEY = 'pixelwar-sky', box = $('sky'), ask = name => box.querySelector(`input[name=${name}]:checked`).value;
  try {
    const v = JSON.parse(localStorage.getItem(KEY));
    if (v && Object.hasOwn(SKY, v.fall)) skyPick = { night: v.night === true, fall: v.fall };
  } catch { /* private window or damaged: a clear day */ }
  const less = k => Math.round((1 - k) * 100);
  function explain() { // worked out from the numbers in weather.js, so the words cannot differ from the rules
    const { night, fall } = skyPick, rule = SKY[fall], sight = night ? rule.dark : rule.sight, say = [], sea = !!chart.naval || !!$('mode').querySelector('[value=naval]:checked');
    if (chart.indoor && !sea) say.push('지붕 아래의 전장이라 밤과 날씨의 영향을 받지 않습니다.');
    else if (sight < 1) {
      say.push(`시야가 ${less(sight)}% 짧아집니다.`);
      if (night && sight > SKY.clear.dark) say.push('눈이 빛을 비춰 다른 밤보다 멀리 보입니다.');
      say.push(rule.noise ? `총소리가 묻혀 들키는 거리가 ${less(rule.noise)}% 줄어듭니다.` : '총을 쏘면 멀리서도 들킵니다.');
      if (!sea && (rule.foot || rule.wheels)) say.push(rule.foot && rule.wheels ? `보병은 ${less(rule.foot)}%, 차량은 ${less(rule.wheels)}% 느려집니다.` : rule.foot ? `눈에 발이 빠져 보병이 ${less(rule.foot)}% 느려집니다.` : `땅이 질어 차량이 ${less(rule.wheels)}% 느려집니다.`);
      if (rule.aim) say.push(`바람에 총탄이 밀려 명중률이 ${less(rule.aim)}% 떨어집니다.`);
      if (fall === 'storm') say.push('번개가 치면 잠깐 멀리까지 보입니다.');
      say.push('양쪽에 똑같이 적용됩니다.');
    }
    $('skynote').textContent = say.join(' '); $('skynote').hidden = !say.length;
  }
  box.querySelector(`[name=hour][value=${skyPick.night ? 'night' : 'day'}]`).checked = true;
  box.querySelector(`[name=fall][value=${skyPick.fall}]`).checked = true;
  box.addEventListener('change', () => {
    skyPick = { night: ask('hour') === 'night', fall: ask('fall') };
    try { localStorage.setItem(KEY, JSON.stringify(skyPick)); } catch { /* not kept */ }
    explain(); $('skynote').scrollIntoView({ block: 'nearest' }); // it may lie below the edge or under the start button
    if (fresh && !$('go').disabled) { applySky(skyPick); resetFog(); } // show it behind the panel right away
  });
  $('mode').addEventListener('change', () => setTimeout(explain)); addEventListener('mapchosen', explain); // after the mode has chosen its map
  explain();
}
