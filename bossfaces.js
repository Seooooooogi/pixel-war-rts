// The commanders' portraits, made by the modeller of the story's faces (sagafaces.js). sagaFace('bennett') gives the canvas.
'use strict';
{
  const SKIN = [240, 190, 150], PALE = [246, 206, 172], TAN = [218, 164, 122], TANNED = [160, 108, 78];
  const khaki = [168, 140, 86], olive = [128, 124, 74], grey = [96, 112, 116], slate = [78, 88, 98];
  Object.assign(sagaLooks, {
    bennett: { skin: TAN, coat: khaki, collar: [104, 78, 52], hat: 'helmet', hatColor: [108, 116, 62], hair: [150, 96, 56], brow: [120, 76, 46], turn: .3, smile: true, strap: true, scarf: [236, 226, 204] },
    rowan: { skin: SKIN, coat: olive, collar: [76, 72, 50], hat: 'tanker', hatColor: [112, 80, 56], hair: [166, 74, 40], brow: [136, 60, 36], turn: -.3, soft: true, smudge: true },
    hart: { skin: TANNED, coat: khaki, collar: [104, 78, 52], hat: 'cap', hatColor: khaki, band: [84, 62, 44], hair: [186, 180, 172], brow: [172, 166, 158], stache: [186, 180, 172], turn: .22, old: true, wide: true },
    lenz: { skin: PALE, coat: grey, collar: [54, 60, 66], hat: 'helmet', hatColor: [78, 88, 90], hair: [214, 184, 110], brow: [170, 138, 78], turn: -.3, stern: true, strap: true, stubble: true },
    vogel: { skin: SKIN, coat: slate, collar: [44, 44, 52], hat: 'cap', hatColor: [94, 108, 118], band: [44, 44, 52], hair: [196, 192, 188], brow: [170, 164, 160], beard: [196, 192, 188], turn: .32, old: true, stern: true, wide: true },
    brandt: { skin: PALE, coat: slate, collar: [168, 62, 54], hat: 'cap', hatColor: [84, 98, 108], band: [44, 44, 52], hair: [70, 48, 40], brow: [62, 42, 36], turn: -.24, soft: true, scarf: [168, 62, 54] },
  });
}
