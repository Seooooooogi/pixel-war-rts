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
    mason: { skin: [128, 84, 62], coat: khaki, collar: [104, 78, 52], hat: 'bun', hair: [120, 112, 108], brow: [70, 52, 46], turn: .28, soft: true, old: true, smile: true },
    ashby: { skin: SKIN, coat: khaki, collar: [96, 118, 72], hat: 'headset', hair: [170, 132, 84], brow: [130, 96, 58], turn: -.3, smile: true },
    burke: { skin: TAN, coat: olive, collar: [76, 72, 50], hat: 'tanker', hatColor: [96, 74, 56], pad: [70, 60, 54], brow: [150, 72, 40], beard: [172, 82, 44], turn: .24, wide: true, stern: true, smudge: true },
    neumann: { skin: PALE, coat: slate, collar: [44, 44, 52], hat: 'cap', hatColor: slate, band: [58, 66, 76], hair: [226, 224, 218], brow: [190, 186, 180], turn: -.26, old: true, glasses: true },
    richter: { skin: PALE, coat: grey, collar: [54, 60, 66], hat: 'headset', hair: [216, 218, 222], brow: [168, 168, 172], turn: .3, soft: true, stern: true },
    schneider: { skin: SKIN, coat: [58, 58, 66], collar: [168, 62, 54], hat: 'tanker', hatColor: [50, 50, 58], pad: [76, 76, 86], hair: [52, 44, 44], brow: [48, 40, 40], turn: -.28, wide: true, stubble: true, scarf: [168, 62, 54] },
    volkov: { skin: TAN, coat: [116, 100, 60], collar: [122, 114, 116], hat: 'cap', hatColor: [122, 114, 116], band: [122, 114, 116], hair: [150, 146, 142], brow: [90, 82, 78], stache: [150, 146, 142], turn: .28, old: true, wide: true, scarf: [122, 114, 116] },
    sokolova: { skin: PALE, coat: [128, 124, 74], collar: [92, 92, 52], hat: 'bun', hair: [222, 180, 92], brow: [170, 130, 66], turn: -.26, soft: true, smile: true },
    orlov: { skin: SKIN, coat: [116, 100, 60], collar: [88, 76, 48], hat: 'headset', hair: [96, 68, 46], brow: [72, 50, 36], turn: .3, glasses: true, stern: true, stubble: true },
    morozova: { skin: PALE, coat: [128, 110, 66], collar: [232, 214, 176], hat: 'tanker', hatColor: [104, 66, 52], pad: [226, 206, 168], hair: [48, 40, 40], brow: [48, 40, 40], turn: -.3, soft: true, smile: true, scarf: [232, 214, 176] },
    berezin: { skin: TAN, coat: [58, 52, 62], collar: [116, 100, 60], hat: 'tanker', hatColor: [50, 46, 58], pad: [66, 62, 74], hair: [206, 172, 100], brow: [150, 116, 66], turn: .26, wide: true, stern: true },
    litvinov: { skin: TAN, coat: [128, 110, 66], collar: [214, 182, 134], hat: 'cap', hatColor: [112, 72, 54], band: [112, 72, 54], hair: [124, 80, 52], brow: [92, 58, 40], beard: [124, 80, 52], turn: -.28, stern: true, smudge: true, scarf: [214, 182, 134] },
    morisaki: { skin: TAN, coat: [150, 140, 84], collar: [112, 78, 52], hat: 'cap', hatColor: [168, 156, 96], band: [112, 78, 52], hair: [150, 146, 142], brow: [96, 90, 86], stache: [150, 146, 142], turn: .28, old: true, stern: true, smudge: true },
    minase: { skin: PALE, coat: [150, 146, 84], collar: [104, 92, 60], hat: 'bun', hair: [44, 38, 42], brow: [44, 38, 42], turn: -.27, soft: true, stern: true },
    togashi: { skin: SKIN, coat: [150, 140, 84], collar: [232, 222, 194], hat: 'cap', hatColor: [150, 140, 84], band: [92, 70, 50], hair: [40, 36, 40], brow: [40, 36, 40], turn: .3, wide: true, stubble: true, scarf: [232, 222, 194] },
    shiomi: { skin: TAN, coat: [70, 78, 100], collar: [222, 176, 84], hat: 'cap', hatColor: [70, 78, 100], band: [48, 52, 70], hair: [222, 220, 214], brow: [190, 186, 180], beard: [222, 220, 214], turn: -.3, old: true, wide: true },
    hanabusa: { skin: PALE, coat: [160, 150, 88], collar: [120, 104, 66], hat: 'headset', hair: [56, 44, 40], brow: [56, 44, 40], turn: .26, soft: true, glasses: true },
    oribe: { skin: SKIN, coat: [150, 146, 84], collar: [112, 78, 52], hat: 'tanker', hatColor: [126, 100, 66], pad: [206, 196, 138], hair: [70, 54, 46], brow: [70, 54, 46], turn: -.24, smile: true },
  });
}
