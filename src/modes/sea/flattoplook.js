// How the carrier, her planes and the flak look. The way ships are drawn is in sealook.js, the rules are in flattop.js. Nothing here changes the battle.
'use strict';
Object.assign(BODIES, {
  flattop() {
    const b = newBody(12.6, 2.9, .6, 4.2), end = 6.2; hullShape(b, 12, 1.9, .8, .6, { fine: 2 });
    fillBody(b, -end, end, -1.3, 1.3, .8, 1.02, (x, y, z) => { // the flight deck, wider than the hull, with a line down the middle and bars where the planes come down
      const wide = x > 4.6 ? 1.05 - (x - 4.6) * .22 : x < -5.4 ? 1.05 : 1.22;
      if (Math.abs(y) > wide) return;
      if (z < .92) return 1;
      const line = Math.abs(y + .12) < .06 && Math.floor((x + 9) * 1.6) % 2, edge = wide - Math.abs(y) < .1 || Math.abs(x) > end - .12, bars = x < -2.6 && x > -4.6 && Math.floor((x + 9) * 2.5) % 2 && Math.abs(y + .12) < .8;
      return line ? 4 : edge ? 3 : bars ? 5 : 2;
    });
    for (const x of [3.3, -4.1]) fillBody(b, x - .5, x + .5, -.62, .38, .92, 1.02, (u, v) => Math.max(Math.abs(u - x), Math.abs(v + .12)) > .4 ? 5 : undefined); // lifts
    for (const x of [-4.4, -2.4, .4, 2.8]) for (const y of [-1.25, 1.25]) fillBody(b, x - .3, x + .3, y - .15, y + .15, .5, .72, () => 5); // galleries under the edge
    fillBody(b, -.7, 1.4, .72, 1.28, 1, 1.75, (x, y, z) => z > 1.65 ? 2 : z > 1.38 && z < 1.52 && Math.floor(x * 5) % 2 ? 5 : 3); // the island: bridge, funnel, mast
    fillBody(b, .55, 1.2, .78, 1.22, 1.75, 2.35, (x, y, z) => z > 2.25 ? 4 : z > 2 && z < 2.14 ? 5 : 3);
    pillar(b, -.15, 1, .26, 1.7, 2.75, 3, 5, 4);
    fillBody(b, .8, .9, .95, 1.05, 2.3, 4, () => 5); fillBody(b, .8, .9, .6, 1.4, 3.3, 3.4, () => 5); fillBody(b, .8, .9, .75, 1.25, 3.7, 3.8, () => 5);
    return b;
  },
  lander() { // an open box with a ramp at the bow
    const b = newBody(3.8, 1.5, .25, 1.3), end = 1.8;
    fillBody(b, -end, end, -.66, .66, -.25, .62, (x, y, z) => {
      const side = Math.abs(y) > .5, ramp = x > end - .16 - z * .12, stern = x < -end + .75;
      if (x > end - z * .12) return;
      if (z < .02) return 6;
      if (z < .16) return side || ramp || stern ? 5 : 2;
      if (stern) return z > .5 ? 2 : 3;
      return side ? z > .52 ? 4 : 1 : ramp ? z > .52 ? 5 : 3 : undefined;
    });
    block3(b, -1.6, -1.15, .3, .6, 1, 3, 5); mast(b, -1.6, 1, 1.25);
    return b;
  },
  wing() { const b = newBody(1.5, 2, .3, .5); planeBody(b, 1); return b; },          // in the air
  parked() { const b = newBody(1.4, 1.4, .1, .6); planeBody(b, .45); return b; },    // on deck with her wings folded
});
function planeBody(b, wide) {
  const far = .85 * wide;
  fillBody(b, -.65, .65, -.12, .12, -.02, .2, (x, y, z) => Math.abs(y) > (x > -.2 ? .11 : .07) ? undefined : x > .52 ? 5 : x > .05 && x < .3 && z > .1 ? 9 : 1);
  fillBody(b, -.02, .34, -far - .05, far + .05, .02, .1, (x, y) => Math.abs(y) > far ? undefined : Math.abs(Math.abs(y) - far * .68) < .1 ? 4 : 1);
  fillBody(b, -.65, -.45, -.34, .34, .06, .14, () => 1); fillBody(b, -.65, -.48, -.05, .05, .1, .36, () => 4);
}
function drawParked(m, flag, roll, trim, up, left, top) { // the planes that are ready stand on the after deck, those being rearmed further back
  const w = hangar(m), n = Math.min(wingsOf(m.team).most, w.ready + w.rest.length);
  for (let k = 0; k < n; k++) {
    const [x, y, z] = onDeck(m, -1.9 - (k >> 1) * 1.35, k % 2 ? -.75 : .35, 1.05, roll, trim, up), t = project(x, y, z);
    drawBody(seaView('parked', flag, m.yaw + .3), Math.round(t.sx) - left, Math.round(t.sy) - top, t.d + .03);
  }
}
function drawPlane(x, y, z, yaw, roll, flag, left, top) {
  const f = seaView('wing', flag, yaw, roll), p = project(x, y, z), g = project(x + SHADOW_X * z, y + SHADOW_Y * z, 0);
  drawShadow(f, Math.round(g.sx) - left, Math.round(g.sy) - top, left, top);
  drawBody(f, Math.round(p.sx) - left, Math.round(p.sy) - top, p.d + 12 + z);
  return p;
}
{
  const over = drawStrikes;
  drawStrikes = (left, top) => { // over the fog, as the big planes are
    over(left, top);
    if (!atSea()) return;
    const w = sea();
    for (const p of w.planes || []) {
      if (p.team !== me && !allSeen() && !shownAt(p.x, p.y)) continue;
      const at = drawPlane(p.x, p.y, p.z, p.yaw, p.roll, flagOf(p.team), left, top);
      if (p.hp < wingsOf(p.team).hp * .5) plume(p.x - Math.cos(p.yaw), p.y - Math.sin(p.yaw), p.z, .5, false, p.x * 3 | 0, left, top);
      if (p.team === me && p.armed && p.to === null && !p.home) flat(Math.round(at.sx) - left - 1, Math.round(at.sy) - top - 14, 3, 2, YELLOW);
    }
    for (const f of w.falls || []) {
      if (f.team !== me && !allSeen() && !shownAt(f.x, f.y)) continue;
      const z = Math.max(.1, f.z * (1 - f.age * f.age / 1.21));
      drawPlane(f.x, f.y, z, f.yaw, f.age * 1.4, 2, left, top); plume(f.x, f.y, z, .9, true, 41, left, top);
    }
    for (const f of w.flak || []) { // a tracer going up, and a puff where the shell bursts
      if (f.team !== me && !allSeen() && !shownAt(f.x0, f.y0) && !shownAt(f.x, f.y)) continue;
      const a = project(f.x0, f.y0, 1), b = project(f.x, f.y, f.z), q = Math.min(1, f.age / .16);
      if (q < 1) for (let k = 0; k < 4; k++) { const t = q - k * .05; if (t > 0) flat(Math.round(lerp(a.sx, b.sx, t)) - left, Math.round(lerp(a.sy, b.sy, t)) - top, 1, 1, FLASH[k < 2 ? 0 : 1]); }
      else { const r = 1 + (f.age - .16) * 7, x = Math.round(b.sx) - left, y = Math.round(b.sy) - top; for (let k = 0; k < 7; k++) flat(Math.round(x + Math.cos(k * 2.4) * r * (k % 3) * .6), Math.round(y + Math.sin(k * 2.4) * r * (k % 3) * .5), 2, 2, SMOKE[k % 2 ? 2 : 1]); }
    }
  };
  const small = drawMiniStrikes;
  drawMiniStrikes = () => { small(); if (!atSea()) return; for (const p of sea().planes || []) { if (p.team !== me && !allSeen() && !shownAt(p.x, p.y)) continue; const g = project(p.x, p.y, 0); mctx.fillStyle = p.team === me ? '#1c1b19' : '#fff'; mctx.fillRect(g.sx / MINI | 0, g.sy / MINI | 0, 2, 2); } };
  const zone = drawCallZone;
  drawCallZone = (kind, a, color, left, top) => { // the circle they search, and the ship they come from
    if (kind !== 'wing') return zone(kind, a, color, left, top);
    for (let k = 0; k < 6.283; k += .07) groundDot(a.x + Math.cos(k) * WINGS.look, a.y + Math.sin(k) * WINGS.look, color, left, top);
    const m = deckFor(me, a.x, a.y);
    if (m) { const d = Math.hypot(a.x - m.x, a.y - m.y); for (let r = 2; r < d; r += .9) groundDot(m.x + (a.x - m.x) / d * r, m.y + (a.y - m.y) / d * r, color, left, top); }
    marker(a.x, a.y, color, left, top);
  };
}
