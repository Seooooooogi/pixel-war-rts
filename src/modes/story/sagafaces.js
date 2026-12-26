// The faces of the story, modelled out of the same spheres and capsules as the soldiers on the battlefield, only seen from close by.
// sagaFace(name) gives a canvas, made once when it is first asked for.
'use strict';
let sagaFace, sagaLooks; // sagaLooks: other files may add faces of their own (bossfaces.js)
{
  const SIZE = 72, CX = 36, CY = 36, made = new Map(), SKIN = [240, 190, 150], PALE = [246, 206, 172], TAN = [218, 164, 122], FIELD = [128, 140, 130];
  const LOOKS = {
    marten: { skin: TAN, coat: [206, 176, 98], collar: [152, 122, 78], hat: 'helmet', hatColor: [122, 142, 70], brow: [96, 72, 56], stache: [112, 84, 62], stubble: true, turn: .3, stern: true, strap: true, stripes: 3 },
    jonas: { skin: PALE, coat: [206, 176, 98], collar: [152, 122, 78], hat: 'headset', hair: [206, 150, 76], brow: [160, 108, 56], turn: -.28, young: true },
    bor: { skin: SKIN, coat: [206, 176, 98], collar: [120, 128, 72], hat: 'helmet', hatColor: [122, 142, 70], brow: [70, 48, 40], hair: [70, 48, 40], turn: .22, wide: true, smile: true, stripes: 1 },
    irena: { skin: PALE, coat: [122, 140, 74], collar: [98, 118, 62], hat: 'hood', hatColor: [98, 118, 62], hair: [150, 62, 40], brow: [122, 54, 38], turn: -.34, soft: true, scarf: [232, 226, 210] },
    greta: { skin: SKIN, coat: [92, 84, 76], collar: [58, 52, 52], hat: 'tanker', hatColor: [104, 74, 56], hair: [226, 196, 116], brow: [170, 134, 74], turn: .3, soft: true, smile: true, smudge: true },
    halen: { skin: TAN, coat: [150, 134, 84], collar: [104, 92, 60], hat: 'cap', hatColor: [150, 134, 84], band: [84, 74, 52], hair: [206, 200, 190], brow: [190, 184, 174], turn: -.2, stern: true, old: true },
    falk: { skin: SKIN, coat: FIELD, collar: [70, 80, 78], hat: 'pot', hatColor: [92, 104, 100], hair: [150, 132, 112], brow: [120, 100, 82], turn: .28, glasses: true, old: true, strap: true, stripes: 3 },
    anselm: { skin: PALE, coat: FIELD, collar: [70, 80, 78], hat: 'headset', hair: [92, 62, 50], brow: [80, 54, 44], turn: -.26, young: true, smile: true },
    dorn: { skin: TAN, coat: FIELD, collar: [70, 80, 78], hat: 'pot', hatColor: [92, 104, 100], hair: [170, 164, 156], brow: [146, 140, 132], beard: [168, 162, 154], turn: .24, wide: true, old: true, stripes: 1 },
    lotte: { skin: PALE, coat: FIELD, collar: [226, 224, 214], hat: 'hood', hatColor: [232, 228, 216], hair: [66, 46, 44], brow: [66, 46, 44], turn: -.32, soft: true, cross: true },
    ziegler: { skin: TAN, coat: [66, 68, 76], collar: [44, 44, 52], hat: 'tanker', hatColor: [58, 58, 66], pad: [84, 84, 94], hair: [178, 88, 48], brow: [150, 74, 42], turn: .3, smile: true, smudge: true },
    kessel: { skin: PALE, coat: [84, 92, 88], collar: [188, 60, 52], hat: 'cap', hatColor: [84, 92, 88], band: [50, 54, 54], hair: [226, 222, 214], brow: [210, 206, 198], turn: -.24, stern: true, old: true },
    baker: { skin: SKIN, coat: [150, 78, 66], collar: [238, 232, 218], hat: 'bun', hair: [178, 158, 140], brow: [140, 116, 98], turn: -.26, soft: true, old: true, stern: true, apron: [238, 232, 218] },
    washer: { skin: SKIN, coat: [104, 122, 140], collar: [226, 222, 208], hat: 'bun', hair: [96, 70, 54], brow: [84, 60, 48], turn: .28, soft: true, apron: [226, 222, 208] },
    ines: { skin: TAN, coat: [58, 74, 104], collar: [226, 222, 208], hat: 'cap', hatColor: [226, 222, 208], band: [44, 54, 78], hair: [58, 44, 44], brow: [58, 44, 44], turn: -.28, soft: true, smile: true },
    hagen: { skin: TAN, coat: [50, 56, 72], collar: [38, 42, 56], hat: 'cap', hatColor: [50, 56, 72], band: [34, 36, 48], hair: [214, 208, 198], brow: [196, 190, 180], beard: [214, 208, 198], turn: .26, wide: true, old: true },
    remer: { skin: PALE, coat: [92, 112, 148], collar: [58, 70, 100], hat: 'cap', hatColor: [92, 112, 148], band: [206, 72, 58], hair: [120, 112, 112], brow: [96, 88, 90], turn: .34, stern: true, old: true, beard: [142, 132, 130] },
  };
  sagaLooks = LOOKS;
  function model(q) {
    const c = Math.cos(q.turn), s = Math.sin(q.turn);
    const to = (r, u, f) => { const a = r * c + f * s, d = f * c - r * s, v = -u * SIN + d * COS; return [(a + v) / R2, (v - a) / R2, u * COS + d * SIN]; }; // right, up, towards the reader
    const ball = (r, u, f, size, color, mode = 'solid') => sphere(...to(r, u, f), size, color, mode), rod = (a, b, r0, r1, color) => capsule(to(...a), to(...b), r0, r1, () => color, 'solid');
    const dab = (r, u, f, w, h, color) => { const p = project(...to(r, u, f)), x = Math.round(p.sx - w / 2), y = Math.round(p.sy - h / 2); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (p.d > zb[(y + j) * W + x + i] - .5) pix[(y + j) * W + x + i] = rgb(...color); };
    const k = q.wide ? 1.1 : 1, dark = [54, 40, 44];
    const dome = (from, tall, wide, color) => { for (let u = 0; u <= tall; u += .14) { const w = wide * Math.sqrt(1 - (u / (tall + .08)) ** 2) - .3; for (let a = 0; w > 0 && a < 6.283; a += .12) ball(Math.sin(a) * w, from + u, Math.cos(a) * w - .06, .3, color); } };
    // shoulders, chest and neck
    rod([-2.05 * k, -3.05, -.1], [2.05 * k, -3.05, -.1], 1.02, 1.02, q.coat); rod([0, -3.25, 0], [0, -4.8, .3], 1.25 * k, 1.9 * k, q.coat);
    for (const e of [-1, 1]) { rod([e * 2.2 * k, -3.2, 0], [e * 2.5 * k, -5, .2], .92, .9, q.coat); rod([e * .2, -2.62, 1.3], [e * .98, -1.95, .5], .26, .34, q.collar); }
    rod([0, -2.4, 0], [0, -1, .05], .72, .72, q.skin);
    if (q.scarf) for (let a = -1.5; a <= 1.5; a += .1) ball(Math.sin(a) * 1.15, -1.85 - Math.cos(a) * .3, Math.cos(a) * 1.25, .42, q.scarf);
    if (q.hat !== 'hood') rod([-1.5 * k, -2.4, .85], [-.9, -4.4, 1.7], .17, .17, q.collar); // a strap over the shoulder
    // the head: skull, jaw, ears, nose
    ball(0, .2, 0, 1.42 * k, q.skin); rod([0, -.45, .22], [0, -.72, .3], 1.12 * k, (q.soft || q.young ? .86 : 1) * k, q.skin);
    for (const e of [-1, 1]) ball(e * 1.38 * k, -.08, -.1, .3, q.skin);
    rod([0, .05, 1.42], [0, -.3, 1.56], .13, q.soft ? .17 : .23, q.skin);
    if (q.beard) { for (let a = -1.25; a <= 1.25; a += .16) ball(Math.sin(a) * 1.12, -.92 + Math.abs(a) * .42 - .1, Math.cos(a) * 1 + .12, .34, q.beard); rod([-.42, -.56, 1.4], [.42, -.56, 1.4], .15, .15, q.beard); }
    if (q.stache) { rod([0, -.56, 1.48], [-.62, -.74, 1.2], .2, .13, q.stache); rod([0, -.56, 1.48], [.62, -.74, 1.2], .2, .13, q.stache); }
    // hair
    const hair = q.hair;
    if (hair && q.hat === 'headset') { for (let n = 0; n < 60; n++) { const a = hash(n, 5) * 6.283, up = .35 + hash(n, 6) * .65, w = Math.sqrt(1 - up * up); if (Math.sin(a) * w > .55 && up < .72) continue; ball(Math.cos(a) * w * 1.25, .35 + up * 1.2, Math.sin(a) * w * 1.25 - .1, .36, hair); } for (const [r, u] of [[-.75, 1.28], [-.35, 1.2], [.1, 1.3], [.55, 1.24]]) rod([r, u + .25, 1], [r + .18, u - .18, 1.32], .26, .13, hair); }
    if (hair && (q.hat === 'cap' || q.hat === 'helmet' || q.hat === 'pot')) for (const e of [-1, 1]) rod([e * 1.3 * k, .55, .1], [e * 1.32 * k, .05, .3], .24, .15, hair);
    if (hair && (q.hat === 'hood' || q.hat === 'tanker')) for (const e of [-1, 1]) { for (const w of [0, .18, .36]) rod([e * .02, 1.22 + w, 1.12 - w * .4], [e * 1.12, .5 + w, .95 - w * .3], .22, .22, hair); rod([e * 1.12, .5, .95], [e * 1.16, -.8, .78], .2, .13, hair); if (q.hat === 'tanker') rod([e * 1.16, -.8, .78], [e * 1.2, -2.3, 1.25], .17, .2, hair); }
    // what is on it
    if (q.hat === 'helmet') { dome(1.02, 1.22, 1.66 * k, q.hatColor); for (let a = 0; a < 6.283; a += .07) ball(Math.sin(a) * 1.78 * k, .92, Math.cos(a) * 1.78 * k, .17, q.hatColor); if (q.strap) for (const e of [-1, 1]) rod([e * 1.36, .5, .55], [e * .72, -1.5, .9], .09, .09, [84, 62, 50]); }
    if (q.hat === 'pot') { dome(.98, 1.2, 1.62 * k, q.hatColor); for (let a = 0; a < 6.283; a += .06) { const deep = Math.cos(a) > .45 ? 0 : Math.min(1, (.45 - Math.cos(a)) * 1.6); for (let u = 0; u <= deep * .85 + .01; u += .16) ball(Math.sin(a) * (1.7 + u * .22) * k, .92 - u, Math.cos(a) * (1.7 + u * .22) * k, .2, q.hatColor); } if (q.strap) for (const e of [-1, 1]) rod([e * 1.3, .3, .6], [e * .72, -1.5, .9], .09, .09, [84, 62, 50]); }
    if (q.hat === 'bun') { for (let n = 0; n < 90; n++) { const a = hash(n, 5) * 6.283, up = .2 + hash(n, 6) * .8, w = Math.sqrt(1 - up * up); if (Math.sin(a) * w > .5 && up < .7) continue; ball(Math.cos(a) * w * 1.34, .3 + up * 1.22, Math.sin(a) * w * 1.3 - .12, .32, hair); } ball(.1, 1.95, -.35, .62, hair); for (const e of [-1, 1]) rod([e * .1, 1.36, .95], [e * 1.2, .55, .7], .24, .24, hair); }
    if (q.apron) { for (const e of [-1, 1]) rod([e * 1.05, -2.6, .95], [e * .8, -4.8, 1.9], .3, .3, q.apron); rod([-.6, -4.1, 1.95], [.6, -4.1, 1.95], .5, .5, q.apron); }
    if (q.hat === 'cap') { rod([0, 1.25, -.1], [0, 1.45, -.1], 1.45, 1.45, q.band); for (let a = 0; a < 6.283; a += .09) ball(Math.sin(a) * 1.42, 1.95 + Math.cos(a) * .12, Math.cos(a) * 1.42 - .1, .4, q.hatColor); ball(0, 1.9, -.1, 1.45, q.hatColor); for (let a = -1.15; a <= 1.15; a += .07) rod([Math.sin(a) * 1.3, 1.02, Math.cos(a) * 1.3], [Math.sin(a) * 1.62, .82, Math.cos(a) * 1.85], .13, .11, [58, 48, 50]); ball(0, 1.62, 1.36, .22, [240, 210, 120]); }
    if (q.hat === 'headset') { for (let a = -1.5; a <= 1.5; a += .06) ball(Math.sin(a) * 1.66, .1 + Math.cos(a) * 1.72, -.15, .13, STEEL); for (const e of [-1, 1]) rod([e * 1.5, 0, .02], [e * 1.7, 0, .02], .46, .42, [70, 62, 66]); rod([1.55, -.35, .3], [.62, -.95, 1.42], .08, .08, STEEL); ball(.55, -.98, 1.46, .2, [58, 54, 60]); }
    if (q.hat === 'hood') { for (let n = 0; n <= 40; n++) { const a = -2.35 + n / 40 * 4.7; for (const f of [.75, .3, -.2]) ball(Math.sin(a) * (1.62 - f * .1), .22 + Math.cos(a) * 1.72, f, .4, q.hatColor); } ball(0, .5, -.5, 1.85, q.hatColor); for (const e of [-1, 1]) rod([e * 1.35, -1.2, .1], [e * 1.7, -2.7, .3], .62, .8, q.hatColor); }
    if (q.hat === 'tanker') { dome(1, .85, 1.58, q.hatColor); for (const r of [-.62, 0, .62]) for (let a = .1; a < 2; a += .07) ball(r, .95 + Math.sin(a) * 1.08, Math.cos(a) * 1.36 - .05, .22, q.pad || [126, 92, 68]); for (const e of [-1, 1]) { rod([e * 1.35, .6, -.1], [e * 1.38, -.6, 0], .42, .4, q.hatColor); rod([e * .34, 1.42, 1.38], [e * .74, 1.42, 1.22], .27, .25, STEEL); } }
    outline(); // before the small dark strokes
    // eyes, brows, mouth
    for (const e of [-1, 1]) {
      const x = e * .56 * k, wide = q.young ? 3 : 2;
      dab(x, .02, 1.36, 4, wide, [250, 240, 226]); dab(x + .02, .02, 1.42, 2, wide, dark);
      rod([x - .3, .36 + (q.stern ? (e < 0 ? .08 : -.08) : q.young ? .1 : .03), 1.36], [x + .3, .36 + (q.stern ? (e < 0 ? -.08 : .08) : q.young ? .1 : .03), 1.36], .09, .09, q.brow);
      if (q.old) dab(x, -.2, 1.42, 3, 1, [190, 138, 108]);
    }
    if (q.glasses) for (const e of [-1, 1]) { const x = e * .56 * k; dab(x, .3, 1.62, 6, 1, [70, 60, 60]); dab(x, -.24, 1.62, 6, 1, [70, 60, 60]); dab(x - .3, .02, 1.62, 1, 5, [70, 60, 60]); dab(x + .3, .02, 1.62, 1, 5, [70, 60, 60]); if (e > 0) dab(0, .1, 1.7, 3, 1, [70, 60, 60]); }
    if (q.cross) { dab(0, 1.52, 1.2, 3, 9, [206, 62, 54]); dab(0, 1.52, 1.2, 9, 3, [206, 62, 54]); }
    if (!q.stache) { const m = [150, 78, 66]; dab(0, q.beard ? -.76 : -.72, 1.6, q.smile ? 6 : 4, 1, m); if (q.smile) { dab(-.36, -.64, 1.5, 1, 1, m); dab(.36, -.64, 1.5, 1, 1, m); } }
    if (q.stubble) for (let n = 0; n < 26; n++) dab((hash(n, 1) - .5) * 1.7, -1 - hash(n, 2) * .55, 1.1, 1, 1, [178, 130, 100]);
    if (q.smudge) { dab(.78, -.28, 1.3, 3, 1, [150, 118, 100]); dab(.86, -.36, 1.3, 2, 1, [150, 118, 100]); }
    if (q.stripes) for (let n = 0; n < q.stripes; n++) for (const [r, u] of [[-.3, -.1], [-.15, 0], [0, .1], [.15, 0], [.3, -.1]]) dab(2.05 * k + r, -3.3 - n * .3 + u, 1.1, 2, 1, [244, 196, 74]);
  }
  sagaFace = name => {
    if (made.has(name)) return made.get(name);
    const canvas = document.createElement('canvas'), g = canvas.getContext('2d'), q = LOOKS[name] || LOOKS.marten; // somebody without a look of their own is a soldier among others
    canvas.width = canvas.height = SIZE;
    newTarget(SIZE, SIZE, CX, CY); model(q);
    const img = g.createImageData(SIZE, SIZE), out = new Uint32Array(img.data.buffer);
    for (let i = 0; i < out.length; i++) out[i] = zb[i] > -1e8 ? pix[i] : 0;
    g.putImageData(img, 0, 0);
    useTarget(field);
    made.set(name, canvas);
    return canvas;
  };
}
