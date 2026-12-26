// How the computer likes to fight: a rusher, a defender, an armoured force, or the plain computer all matches had before.
// A style only changes choices (what to raise, where to go, when to attack or dig). It never earns more or aims better: that is the level's work.
// battle.style = [style of side 0, style of side 1], names from STYLES; nothing there means plain. It is saved with `battle`.
'use strict';
const PLAIN = {
  name: '균형형', about: '여러 병과를 고루 섞어 싸웁니다', tip: '',
  build: ['rifle', 'mg', 'rifle', 'assault', 'tank', 'mortar', 'rifle', 'mg', 'tank'], // the order of raising; a type this game does not have is left out
  tankTime: 1, line: 0, tanks: 0,     // saving fuel for tanks: times the usual moment, squads more or fewer to have first, tanks more or fewer in the end
  odds: 1, nerve: 1,                  // times the advantage wanted before attacking; times the loss that sends a squad home (less: stays longer). Careful is strong here: more of either wins far more often, so measure after a change
  star: 5.5, side: 3.6, fuel: 0,      // what a star, another flag, and fuel on top of that are worth while not its own
  keep: .8, stay: .7, crowd: 1.7,     // what its own quiet star is worth, the chance to stay on it, how much squads avoid going to the same place
  drive: { from: 330, force: 5, odds: 2, men: 3, pause: 90, behind: false }, // the attack on the headquarters; from, force, odds, pause as in HQ. behind: also with fewer stars than the other side
  dig: 1, spare: 60,                  // how often it digs (0: never), manpower it keeps while doing so
  save: 0, calls: 1,                  // save: fuel that support calls must leave, and none before there are two tanks; times the worth a target needs before bombs or guns are called
  sniper: true, cars: null,           // cars: how many of each to raise, in place of a throw of the dice
};
const STYLES = {
  plain: PLAIN,
  rush: { ...PLAIN, name: '돌격형', about: '초반부터 돌격 분대를 뭉쳐 밀고 들어오고, 본부도 일찍 노립니다', tip: '기관총과 엄폐로 첫 공격을 막아내세요',
    build: ['rifle', 'assault', 'rifle', 'assault', 'mg', 'assault', 'rifle', 'tank', 'rifle', 'assault'],
    tankTime: 1.5, line: 1, tanks: -1, odds: .75, nerve: .65 /* a hair over .625, or the last man of a squad of four stays and dies: 1 / 4 of a squad against .4 * nerve */, star: 6.2, side: 3, keep: .4, stay: .45, crowd: 1,
    drive: { from: 260, force: 5, odds: 1.5, men: 4, pause: 90, behind: false }, dig: 0, sniper: false, cars: { scout: 0, carrier: 1 } },
  hold: { ...PLAIN, name: '방어형', about: '★을 차지하면 기관총과 진지로 굳게 지키고, 멀리서 포를 쏩니다', tip: '방어가 굳기 전에 ★을 먼저 차지하고, 박격포와 연막으로 뚫으세요',
    build: ['rifle', 'mg', 'rifle', 'rifle', 'mg', 'mortar', 'tank', 'rifle'],
    odds: 1.15, nerve: 1, star: 5.5, side: 3.6, keep: 1.8, stay: .9, crowd: 1.6,
    drive: { from: 540, force: 6.5, odds: 2.5, men: 3, pause: 150, behind: false }, dig: 1.5, spare: 40, calls: .85, cars: { scout: 0 } },
  armour: { ...PLAIN, name: '기갑형', about: '연료 거점을 먼저 챙기고, 차량과 전차를 빨리, 많이 보냅니다', tip: '연료 거점을 빼앗고 로켓조나 대전차포를 준비하세요',
    build: ['rifle', 'rifle', 'tank', 'mg', 'tank', 'rifle', 'tank', 'tank'],
    tankTime: .45, tanks: 2, odds: .9, nerve: .9, fuel: 2.2,
    drive: { ...PLAIN.drive, from: 390 }, dig: .5, save: 85, sniper: false, cars: { scout: 1, carrier: 0 } },
};
const styleOf = t => STYLES[battle.style?.[t]] || PLAIN;
const savesUp = (t, fuel) => { const { save } = styleOf(t); if (fuel > 0 && robotKeeps(t)) return true; return !!save && fuel > 0 && (stock[t].fuel < fuel + save || squads.filter(s => s.team === t && s.type === 'tank' && s.men.length).length < 2); }; // from robotStrike() and robotSupport(): no call that costs a tank
const RANDOM_STYLES = ['rush', 'hold', 'armour'];
let stylePick = { foe: 'random', yellow: 'random', blue: 'random' }; // for the next match; yellow and blue are the sides of a match that is only watched
const rollStyle = pick => STYLES[pick] ? pick : RANDOM_STYLES[Math.random() * RANDOM_STYLES.length | 0];
function setStyles(watch = false) { // right after newBattle(), once it is known what kind of match this is
  const stage = battle.stage !== undefined && typeof STAGES !== 'undefined' ? STAGES[battle.stage] : null;
  battle.style = [watch ? rollStyle(stylePick.yellow) : 'plain', watch ? rollStyle(stylePick.blue) : stage ? stage.style || 'plain' : battle.mission ? 'rush' : /* survival.js: they come to attack */ rollStyle(stylePick.foe)];
}
