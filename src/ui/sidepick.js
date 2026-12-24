// Choosing the faction on the start and result screens, and the page of the help that compares the two. The factions themselves are in faction.js.
// The radios are plain markup in index.html (#sidepick, name="side"); the choice is kept in this browser. Whoever needs to know of a change listens to them.
'use strict';
let sidePicked, paintSides; // the player's faction for a new battle: faction.js asks; paintSides: once the sprites are there, from makePanels()
{
  const KEY = 'pixelwar-side', box = $('sidepick'), radio = side => box.querySelector(`[value=${side}]`), now = () => box.querySelector(':checked').value;
  const modeNow = () => $('mode').querySelector(':checked').value;
  try { const v = localStorage.getItem(KEY); if (FACTIONS[v]) radio(v).checked = true; } catch { /* private window: the Allies */ }
  sidePicked = () => modeNow() === 'story' ? SAGAS[sagaTale()].side : modeNow() === 'watch' ? campPicked() : now(); // the company of a story has its own; foepick.js knows who is watched
  const explain = () => { box.querySelector('.note').textContent = `${FACTIONS[now()].about}.${['free', 'online', 'conquest'].includes(modeNow()) ? '' : ` 적은 ${FACTIONS[otherSide(now())].name}입니다`}`; };
  $('mode').addEventListener('change', explain);
  for (const side of Object.keys(FACTIONS)) radio(side).closest('label').querySelector('small').textContent = FACTIONS[side].line;
  explain();
  box.addEventListener('change', () => { try { localStorage.setItem(KEY, now()); } catch { /* not kept */ } explain(); });
  $('again').addEventListener('click', () => { // the same battle once more, also one that was loaded: with the same faction
    if (!['story', 'watch'].includes(modeNow()) && sideOf(0) !== now()) { radio(sideOf(0)).checked = true; explain(); radio(sideOf(0)).dispatchEvent(new Event('change', { bubbles: true })); }
  }, true);
  let painted = false;
  paintSides = () => {
    if (painted) return;
    painted = true;
    for (const side of Object.keys(FACTIONS)) unitPortrait(radio(side).closest('label').querySelector('canvas'), faceOf('tank', side));
  };
  $('sidehelp').innerHTML = `<dt>세 진영</dt><dd>${Object.values(FACTIONS).map(f => `<b>${f.name}</b>: ${f.about}`).join('. ')}</dd>` + BUYS.map(([type]) => `<dt>${UNITS[type].name}</dt><dd>${Object.values(FACTIONS).map(f => `<b>${f.name} ${f.units[type].unit.name}</b>: ${f.units[type].line}`).join('<br>')}</dd>`).join('');
}
