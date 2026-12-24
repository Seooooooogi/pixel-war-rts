// Behind the start menu a battle goes on by itself, as on an arcade machine: the computer leads both sides, and nobody is asked for anything.
// battle.demo marks it. It is a watched match (battle.watch), so nothing is told, saved or recorded, and it never sets `running`.
// Every way into a match begins with newBattle(), which makes a fresh `battle`; so nothing has to be tidied up when the player starts one.
// In the graveyard, which is only there after the zombie defence was opened, the pits fire on the dead instead.
'use strict';
let stepDemo; // called from frame() in main.js, before drawing
{
  const DEMO = { long: 240, graves: 100, fade: .45, near: 11, stay: 7, apart: 8.5 }; // seconds of a battle, and of one with the dead; seconds of fading; how far a fight reaches; seconds at one place at least; how far from the star each side starts
  const CASTS = [
    [['rifle', 'tank'], ['mg', 'rifle'], ['assault', 'rocket']],
    [['rifle', 'at'], ['rifle', 'tank'], ['mg', 'flamer']],
    [['assault', 'mg'], ['rifle', 'scout', 'mortar'], ['rifle', 'tank']],
  ]; // what a side sends to each of the three stars
  let quiet = false, fading = 0, wait = 0, spot = null, look = null, turn = Math.random() * CASTS.length | 0;

  // on for everyone, also where the system asks for less motion: there the view cuts from place to place instead of gliding. The settings page turns it off
  const KEY = 'pixelwar-demo', button = $('demoswitch');
  let on = true, shot = null; // shot: the place the view was last cut to
  try { on = localStorage.getItem(KEY) !== 'off'; } catch { /* storage is closed */ }
  const name = () => { button.textContent = on ? '데모 전투 켬' : '데모 전투 끔'; button.setAttribute('aria-pressed', on); };
  button.addEventListener('click', () => {
    on = !on; name(); hear('ack');
    try { on ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, 'off'); } catch { /* only for now */ }
    if (!on && battle.demo) { newBattle(); shade(1); } // the quiet battlefield again
  });
  name();

  const loud = hear;
  hear = (...a) => { if (!quiet) loud(...a); }; // the buttons of the menu still click

  // the menu is up, no other screen lies over it, and the battlefield is not being drawn or built on
  const may = () => on && !chart.storeys && !running && fresh && !battle.draft && !battle.online && !$('panel').hidden && $('saga').hidden && !$('go').disabled && pages.now() !== 'forge' && document.body.classList.contains('atmenu');

  function put(s, x, y, face) { // stands him there, as if he had always been
    chooseSlots(s, x, y, face, s.men.length).forEach((p, k) => { const m = s.men[k]; [m.x, m.y] = p; m.yaw = m.turret = face; });
    s.x = x; s.y = y; s.dest = [x, y]; s.face = face;
  }
  function begin() {
    newBattle(1); picked.clear(); before.clear();
    battle.demo = battle.watch = true; spot = look = null;
    if (chart.only) return graves();
    battle.aim = [1, 1]; battle.pay = [1.3, 1.3]; battle.style = [rollStyle(), rollStyle()];
    battle.time = 200; // tanks may come from the start
    squads = []; men = []; battle.names = {}; battle.report = undefined;
    const stars = POINTS.filter(p => p.kind === 'victory');
    for (const t of [0, 1]) {
      const cast = CASTS[(turn + t) % CASTS.length], [hx, hy] = BASES[t];
      stars.forEach((p, k) => cast[k % cast.length].forEach((type, n) => {
        const a = Math.atan2(hy - p.y, hx - p.x), far = DEMO.apart + (rear(type) ? 5 : 0), side = (n - .5) * 4;
        put(raise(t, inRooms(type)), clamp(p.x + Math.cos(a) * far - Math.sin(a) * side, -31, 31), clamp(p.y + Math.sin(a) * far + Math.cos(a) * side, -31, 31), a + Math.PI);
      }));
      Object.assign(stock[t], { manpower: 320, fuel: 60 });
    }
    turn++;
    for (const p of POINTS) if (p.kind !== 'base' && p.kind !== 'victory') { // each side holds what lies nearer to it
      const [a, b] = BASES.map(h => Math.hypot(p.x - h[0], p.y - h[1]));
      if (Math.abs(a - b) > 6) Object.assign(p, { owner: a < b ? 0 : 1, by: a < b ? 0 : 1, hold: 1 });
    }
    supply();
  }
  function graves() {
    beginMission('zombie'); battle.time = 60;
    const m = battle.mission;
    m.pads.forEach((p, k) => { if (!p.type) armPad(p, ['mg', 'flame', 'mortar', 'quad'][k % 4]); p.level = 2; });
  }

  /* ---------- where to look: the place with the most fighting, for a while ---------- */
  function choose() {
    const hot = s => (s.target ? 1 : 0) + (s.hitAgo < 2 ? 1.5 : 0) + (armored(s) ? .5 : 0);
    let best = null, top = -1;
    for (const p of chart.only ? battle.mission.gates : POINTS) {
      const here = squads.filter(s => s.men.length && Math.hypot(s.x - p.x, s.y - p.y) < DEMO.near), both = here.some(s => !s.team) && here.some(s => s.team);
      const v = here.reduce((n, s) => n + hot(s), 0) * (both ? 1.5 : 1) + (p === spot ? 1.5 : 0) + (p.kind === 'victory' ? .5 : 0);
      if (v > top) { top = v; best = p; }
    }
    wait = best === spot ? 2 : DEMO.stay; spot = best;
  }
  function film(dt) {
    if ((wait -= dt) < 0 || !spot) choose();
    const near = chart.only ? [] : squads.filter(s => s.men.length && s.state !== 'retreat' && (s.target || s.hitAgo < 2) && Math.hypot(s.x - spot.x, s.y - spot.y) < DEMO.near);
    let x = spot.x, y = spot.y;
    if (near.length) { x = (x + near.reduce((a, s) => a + s.x, 0) / near.length * 2) / 3; y = (y + near.reduce((a, s) => a + s.y, 0) / near.length * 2) / 3; }
    const p = project(x, y, 1), r = $('panel').firstElementChild.getBoundingClientRect(), to = { x: p.sx, y: p.sy };
    if (pages.now() === 'home' && r.right < innerWidth - 60) to.x -= r.right / 2 / scale; // into the middle of what the menu leaves free; above the menu of an upright phone fit() does it
    to.x = clamp(to.x, VW / 2, MAP_W - VW / 2); to.y = clamp(to.y, VH / 2, MAP_H - VH / 2);
    if (STILL && look && shot === spot) { cam.x = look.x; cam.y = look.y; hold(); return; }
    if (!look || STILL) { look = { x: to.x, y: to.y, vx: 0, vy: 0 }; shot = spot; }
    else { // sets off and arrives gently
      const k = 1.1; // a spring that does not swing
      for (const [a, v] of [['x', 'vx'], ['y', 'vy']]) { look[v] += ((to[a] - look[a]) * k * k - look[v] * 2 * k) * dt; look[a] += clamp(look[v], -90, 90) * dt; }
    }
    cam.x = look.x; cam.y = look.y; hold(); glide();
  }
  // The picture is drawn on whole game pixels, each several pixels of the screen wide. A slow view that moves by whole ones is seen to jerk, so the
  // canvas is pushed the rest of the way, by whole pixels of the screen, which keeps every game pixel sharp.
  let pushed = '';
  function push(x, y) { const v = x || y ? `translate(${x}px,${y}px)` : ''; if (v !== pushed) canvas.style.transform = pushed = v; }
  function glide() {
    const dpr = devicePixelRatio || 1, x = cam.x - VW / 2, y = cam.y - VH / 2, left = Math.floor(x), top = Math.floor(y), rest = v => -Math.round(v * scale * dpr) / dpr;
    cam.x = left + VW / 2; cam.y = top + VH / 2;
    push(rest(x - left), rest(y - top));
  }

  const shade = v => { canvas.style.opacity = v >= 1 ? '' : v.toFixed(2); };
  stepDemo = dt => {
    if (!may()) { push(0, 0); if (canvas.style.opacity) shade(1); fading = 0; return; }
    if (screenCovered) return; // app.js: nobody could see it
    quiet = true;
    try {
      if (!battle.demo) { begin(); fading = -DEMO.fade; } // the first one comes out of the paper
      else if (!fading && battle.time > (chart.only ? 60 + DEMO.graves : 200 + DEMO.long)) fading = DEMO.fade;
      if (fading > 0 && (fading -= dt) <= 0) { begin(); fading = -DEMO.fade; }
      else if (fading < 0) fading = Math.min(0, fading + dt);
      shade(fading > 0 ? fading / DEMO.fade : 1 + fading / DEMO.fade);
      step(dt);
      if (battle.over) begin(); // never left standing: the panel would take it for a result
      film(dt);
    } finally { quiet = false; }
  };
}
