// Zooming: mouse wheel, trackpad pinch, the + and - keys and the two buttons. Two fingers on a touch screen are in controls.js.
// A step is one whole device pixel per game pixel, so the picture stays sharp; the ground under the pointer stays where it is.
'use strict';
function zoomAt(step, x, y) { // x and y on the page
  const r = canvas.getBoundingClientRect(), dx = x - r.left - padX, dy = y - r.top - padY, px = cam.x - VW / 2 + dx / scale, py = cam.y - VH / 2 + dy / scale;
  const before = scale, hx = hover && hover[0] * scale + padX, hy = hover && hover[1] * scale + padY;
  zoom += step; fit();
  if (scale === before) return;
  const q = canvas.getBoundingClientRect(); // the margins may have changed
  cam.x = px - (x - q.left - padX) / scale + VW / 2; cam.y = py - (y - q.top - padY) / scale + VH / 2; hold();
  if (hover) hover = [(hx - padX) / scale, (hy - padY) / scale];
}
function stretched(k) { // how far fingers have to spread for one step: less when the steps are small
  const dots = Math.round(scale * (window.devicePixelRatio || 1)), need = to => Math.pow(to / dots, .7);
  return k > need(dots + 1) ? 1 : k < need(Math.max(dots - 1, .5)) ? -1 : 0;
}
function zoomMiddle(step) { const r = canvas.getBoundingClientRect(); zoomAt(step, r.left + r.width / 2, r.top + r.height / 2); }
function zoomSigns() { // called by fit()
  $('nearer').disabled = zoom >= zoomEnds[1]; $('wider').disabled = zoom <= zoomEnds[0];
}
const busy = () => act && act.moved && act.kind !== 'pan'; // a box or a facing being drawn is measured in the old size

// A mouse wheel zooms and two fingers on a trackpad move the view. Browsers do not say which it is: a trackpad reports whole
// pixels with wheelDelta exactly three times as large, or moves sideways too; a wheel comes in lines, fractions or notches of 120.
const byWheel = e => e.deltaMode === 1 || (!e.deltaX && !e.shiftKey && (e.deltaY % 1 !== 0 || (e.wheelDeltaY !== undefined && Math.abs(e.wheelDeltaY) !== Math.abs(e.deltaY) * 3)));
let wheelAt = -999, wheelZooms = false, stepAt = -999, squeeze = 0;
canvas.addEventListener('wheel', e => {
  e.preventDefault();
  if (e.timeStamp - wheelAt > 200) { wheelZooms = byWheel(e); squeeze = 0; } // decided once per gesture
  wheelAt = e.timeStamp;
  if (e.ctrlKey && Math.abs(e.deltaY) < 50) { // a pinch on a trackpad arrives as a wheel with Ctrl held down
    squeeze -= e.deltaY;
    const dots = scale * (window.devicePixelRatio || 1), need = Math.log((dots + 1) / dots) * 65;
    if (Math.abs(squeeze) > need) { if (!busy()) zoomAt(Math.sign(squeeze), e.clientX, e.clientY); squeeze = 0; }
  } else if (e.ctrlKey || wheelZooms) {
    if (!e.deltaY || busy() || e.timeStamp - stepAt < 70) return; // one step a notch, however many events it sends
    stepAt = e.timeStamp; zoomAt(e.deltaY < 0 ? 1 : -1, e.clientX, e.clientY);
  } else { const k = e.deltaMode ? 16 : 1; cam.x += e.deltaX * k / scale; cam.y += e.deltaY * k / scale; hold(); }
}, { passive: false });
addEventListener('wheel', e => { if (e.ctrlKey) e.preventDefault(); }, { passive: false }); // over the panels, a pinch must not zoom the page
// Safari on a Mac has its own events for a trackpad pinch; on an iPhone they come along with the fingers and are left alone
let gripped = 1;
addEventListener('gesturestart', e => { e.preventDefault(); gripped = 1; });
addEventListener('gesturechange', e => {
  e.preventDefault();
  if (fingers.size || matchMedia('(pointer:coarse)').matches || busy()) return;
  const step = stretched(e.scale / gripped);
  if (step) { gripped = e.scale; zoomAt(step, e.clientX, e.clientY); }
});
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey || !active() || busy()) return;
  const step = e.code === 'Equal' || e.code === 'NumpadAdd' ? 1 : e.code === 'Minus' || e.code === 'NumpadSubtract' ? -1 : 0;
  if (step) { e.preventDefault(); zoomMiddle(step); }
});
$('nearer').addEventListener('click', () => { zoomMiddle(1); $('nearer').blur(); });
$('wider').addEventListener('click', () => { zoomMiddle(-1); $('wider').blur(); });
