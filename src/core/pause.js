// Tactical pause: the fighting stands still while squads are picked, ordered and raised as usual.
// `running` stays true, so everything that asks active() keeps working; only step() is skipped (see frame() in main.js).
'use strict';
let halted = false;
function setHalted(on) {
  halted = on;
  document.body.classList.toggle('halted', on);
  const b = document.getElementById('halt');
  b.setAttribute('aria-pressed', on); b.firstChild.data = on ? '진행' : '일시정지';
  hear(on ? 'tick' : 'ack');
}
document.getElementById('halt').addEventListener('click', e => { if (active()) setHalted(!halted); e.currentTarget.blur(); });
addEventListener('keydown', e => {
  if (e.code !== 'Space' || e.metaKey || e.ctrlKey || e.altKey || !active()) return;
  e.preventDefault(); document.activeElement?.blur(); // or the space bar would also press the last button used
  if (!e.repeat) setHalted(!halted);
});

// what every squad of the player has been told to do, so that a whole plan can be checked before going on
function drawPlans(left, top) {
  if (!halted) return;
  for (const s of squads) {
    if ((s.team !== me && !battle.watch) || !s.men.length || s.riding) continue;
    // an enemy that slipped into the fog is marked where it was last seen; a house to go into gets the colour of a move
    const prey = s.target && !shown(s.target) ? memory[me].get(s.target) : s.target, foe = prey || (s.siege && middle(s.siege)), into = s.board || (s.enter && middle(s.enter)), to = foe ? [foe.x, foe.y] : into ? [into.x, into.y] : s.state !== 'hold' ? s.dest : null;
    if (!to) continue;
    const color = foe ? RED : into ? YELLOW : s.state === 'retreat' ? AMBER : WHITE, a = project(s.x, s.y, 0), b = project(to[0], to[1], 0), d = Math.hypot(b.sx - a.sx, b.sy - a.sy);
    for (let r = 10; r < d - 8; r += 7) {
      const x = Math.round(lerp(a.sx, b.sx, r / d)) - left, y = Math.round(lerp(a.sy, b.sy, r / d)) - top;
      flat(x - 1, y - 1, 4, 4, INK); flat(x, y, 2, 2, color);
    }
    if (foe || into || !picked.has(s)) marker(to[0], to[1], color, left, top); // a picked squad on the move already shows where each man will stand
  }
}
