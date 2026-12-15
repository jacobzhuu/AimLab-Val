import { shell, loop } from './shell.js'

// The silhouettes share the same glove and animation space. The front edge
// is also the origin of the short-lived flare in the first-person rig.
export const compactLengths = { classic: 315, shorty: 480, frenzy: 337, ghost: 510, bandit: 375, sheriff: 431 }
// Height of the inset on the top plane at the hand-off anchor.
export const compactDecks = { classic: 54, shorty: 58, frenzy: 49, ghost: 50, bandit: 65, sheriff: 68 }

const seam = 0x10141c, black = 0x1e232d, carbon = 0x303744, slate = 0x444b57
const alloy = 0x5c6571, amber = 0xe7a362
const bronze = 0x856a56, enamel = 0xe6dcc5
const satin = 0x505763, plate = 0x3d454f, highlight = 0x747b87
const sides = [-1, 1]

// Keep the hinge point fixed through both passes of the inspection animation.
function handle(g, id) {
  const { panel, box, piece } = g
  const end = id === 'frenzy' ? -285 : -226
  panel(black, 0, 66, [
    [-89, -26], [-41, -76], [end * -0.32 - 42, end], [end * -0.32 + 39, end],
    [67, -114], [50, -62], [61, -40], [57, -16],
  ], 6)
  box(seam, 0, end + 3, -end * 0.32, 83, 26, 100, 6, -0.11)
  box(slate, 0, end + 5, -end * 0.32, 85, 6, 101, 2, -0.11)
  panel(carbon, 0, 30, [
    [-165, -23], [-145, -88], [-118, -106], [-5, -108],
    [-8, -95], [-115, -92], [-132, -81], [-139, -19],
  ], 3)
  if (id === 'sheriff' || id === 'shorty') {
    shell(piece, carbon, [[36, 34, -70, -37, 11], [65, 36, -76, -43, 9], [79, 27, -78, -54, 9]])
  } else {
    shell(piece, black, [[40, 38, -58, -17, 10], [67, 37, -48, -15, 9], [79, 27, -40, -22, 8]])
    shell(piece, carbon, [[72, 29, -43, -20, 8], [81, 26, -39, -24, 6]])
    box(black, 0, -31, 81, 32, 6, 3, 1)
    box(slate, 0, -28, 82, 29, 1.5, 1.6)
  }
  for (const s of sides) {
    panel(seam, 38 * s, 4, [[-22, -66], [42, -65], [90, -207], [37, -212], [-16, -95]], 2)
    panel(carbon, 40 * s, 3, [[-16, -72], [37, -70], [82, -197], [42, -203], [-10, -94]], 2)
    for (let i = 0; i < 9; i++) {
      box(black, 42 * s, -85 - 13 * i, 15 + i * 4.5, 4, 5, 42, 1, 0.15)
      box(slate, 44 * s, -83 - 13 * i, 15 + i * 4.5, 1, 1.5, 39, 0, 0.15)
    }
    stud(g, s, 38, -56, 24, 8)
  }
}

// The side marks are shallow, dark-on-dark relief. Only the cut edge is bright.
function stud({ disc, box }, s, x, y, z, r) {
  disc(seam, s * x, y, z, r, 4, 12, true)
  disc(alloy, s * (x + 2), y, z, r * 0.75, 2, 12, true)
  disc(black, s * (x + 3), y, z, r * 0.55, 2, 6, true)
  box(seam, s * (x + 4), y, z, 1, r * 0.24, r * 0.82, 0, -0.68)
}

function classic(g) {
  const { piece, box, panel, disc } = g
  const y = compactDecks.classic
  shell(piece, plate, [
    [-306, 28, -23, 9, 7], [-278, 34, -33, 9, 7], [-174, 35, -35, 10, 6],
    [-132, 39, -48, 10, 6], [36, 40, -52, 8, 6], [66, 31, -38, 2, 9],
  ])
  shell(piece, satin, [
    [-315, 27, -17, 33, 8], [-302, 37, -24, 51, 11], [-238, 41, -17, y, 13],
    [-14, 41, -19, y, 13], [32, 40, -16, 51, 10], [48, 30, -14, 43, 8],
  ])
  // Flush stripe and stepped shoulders with an open notch in the trailing edge.
  shell(piece, carbon, [[-238, 20, 50, 55, 2], [-220, 24, 50, 56, 2], [-138, 24, 50, 56, 2]])
  shell(piece, carbon, [[-68, 24, 50, 56, 2], [36, 24, 50, 56, 2]])
  box(black, 0, 56, -185, 26, 2, 88)
  box(carbon, 0, 55, -25, 28, 3, 54)
  box(plate, 0, 56, -267, 13, 13, 23, 2, -0.14)
  box(amber, 0, 59, -255, 6, 5, 2, 0.9)
  for (const s of sides) {
    panel(slate, 40 * s, 3, [[-281, 26], [-152, 26], [-130, -4], [-259, -4]], 1)
    box(alloy, s * 41.5, 23, -220, 1.7, 1.6, 102)
    panel(carbon, 39 * s, 5, [[-235, -15], [-203, -21], [-54, -22], [-39, -15]])
    for (let i = 0; i < 7; i++) {
      const z = 10 - i * 10
      box(carbon, s * 41, 13, z, 3, 45, 4.5, .6, -.22)
      box(alloy, s * 42.4, 14, z + 2, 1, 43, 1.3, 0, -.22)
    }
    panel(carbon, 41 * s, 4, [[-127, -19], [-82, -17], [-65, -39], [-113, -38]], 1)
    panel(black, s * 44, 8, [[-103, -16], [-51, -17], [-48, -36], [-96, -39]], 3)
    panel(satin, s * 50, 5, [[-94, -18], [-54, -19], [-51, -31], [-93, -34]], 2)
    box(highlight, s * 53, -21, -75, 1.5, 2, 34)
    stud(g, s, 44, -26, -116, 6)
    panel(black, s * 14, 14, [[-61, 52], [-38, 66], [5, 68], [13, 52]], 2)
    panel(slate, s * 23, 2, [[-51, 52], [-34, 62], [3, 63], [8, 52]], 1)
    box(carbon, 14 * s, 60, 9, 17, 15, 5, 2)
    disc(amber, 10 * s, 62, 12, 3.2, 3, 14)
  }
  // Sculpt the dark inset on a slope. The narrow side faces roll from a
  // cool highlight to shadow as the model turns across the screen.
  shell(piece, seam, [[32, 25, -26, 44, 7], [46, 18, -26, 41, 7], [59, 13, -26, 10, 6]])
  shell(piece, satin, [[10, 33, 41, 54, 4], [27, 34, 40, 54, 6], [43, 29, 38, 51, 6]])
  for (const s of sides) {
    shell(piece, satin, [[17, 13, -31, 53, 7], [38, 12, -38, 50, 6],
      [53, 11, -36, 30, 6], [72, 9, -29, -10, 5]], s * 23)
    shell(piece, alloy, [[32, 2, 45, 51, 1], [40, 2, 41, 49, 1],
      [53, 2, 18, 27, 1], [69, 2, -16, -6, 1]], 17 * s)
    stud(g, s, 39, 3, 28, 5)
    box(alloy, s * 39, 10, 30, 5, 13, 5, 1, -.31)
    box(plate, s * 44, -23, -70, 16, 23, 39, 4)
    stud(g, s, 53, -26, -72, 10)
  }
  disc(plate, 0, 24, 51, 5, 8, 16)
  panel(carbon, 0, 21, [[50, -4], [63, 9], [70, 5], [71, -4], [87, -7], [89, -16], [81, -27], [58, -24]], 2)
  for (let i = 0; i < 4; i++) box(i ? slate : alloy, 0, -8 - i * 3, 89, 19, 1.7, 4)
  shell(piece, plate, [[32, 36, -51, -22, 9], [67, 34, -47, -20, 12], [85, 24, -36, -26, 5]])
}

function shorty(g) {
  const { piece, disc, box, panel } = g
  const y = compactDecks.shorty
  shell(piece, carbon, [
    [-210, 59, -39, 42, 17], [-188, 65, -44, 49, 20], [-161, 66, -51, y, 22],
    [-70, 52, -52, y, 18], [-35, 41, -51, 51, 16], [-12, 34, -47, 39, 15],
  ])
  shell(piece, black, [[-201, 48, -53, -30, 8], [-115, 58, -61, -25, 12], [60, 34, -46, -22, 9]])
  for (const s of sides) {
    const x = s * 34
    disc(plate, x, 3, -331, 35, 298, 28)
    disc(carbon, x, 3, -474, 35.6, 10, 28)
    for (const z of [-275, -218]) {
      disc(carbon, x, 3, z, 36, 8, 28)
      disc(slate, x, 3, z + 4, 36.4, 2, 28)
    }
    disc(satin, x, 3, -210, 36.2, 17, 28)
    // Broad unbroken highlights over the two rounded shoulders.
    shell(piece, slate, [[-205, 32, -32, 38, 26], [-164, 37, -39, 47, 29],
      [-78, 37, -28, 55, 32], [-31, 34, -19, 56, 32]], s * 43)
    shell(piece, carbon, [[-38, 35, -15, 57, 28], [-24, 33, -18, 55, 30]], s * 43)
    shell(piece, plate, [[-24, 32, -16, 54, 28], [-20, 30, -13, 51, 26]], s * 43)
    panel(plate, s * 49, 5, [[-183, -21], [-140, -33], [-32, -14], [2, -31],
      [-18, -43], [-136, -58]], 2)
    stud(g, s, 61, -36, -130, 7)
  }
  box(carbon, 0, 29, -338, 28, 21, 254, 5)
  box(satin, 0, 41, -338, 21, 6, 240, 1.5)
  box(black, 0, 44, -338, 6, 2, 237)
  box(carbon, 0, 47, -445, 16, 11, 18, 2)
  box(amber, 0, 49, -435, 6, 5, 4, 1)
  box(black, 0, -40, -317, 104, 46, 198, 13)
  for (let i = 0; i < 6; i++) box(carbon, 0, -40, -365 + i * 21, 110, 54, 11, 4)
  // Continue the centre spine towards the wrist with a broad curved
  // saddle. Both shoulders remain visible above the supporting hand.
  shell(piece, slate, [[-163, 52, -14, 59, 14], [-84, 47, -36, 63, 14],
    [-33, 45, -52, 59, 12], [17, 44, -69, 34, 11], [62, 41, -88, -6, 12],
    [106, 41, -128, -55, 12], [124, 40, -149, -83, 14]])
  shell(piece, carbon, [[-88, 15, 52, 64, 4], [-65, 16, 50, 65, 6], [-48, 6, 50, 62, 4],
    [-25, 5, 40, 56, 3], [14, 5, 22, 39, 3], [42, 9, 4, 13, 4]])
  box(black, 0, 65, -57, 25, 10, 22, 4)
  box(satin, 0, 70, -57, 23, 4, 20, 1.7)
  box(carbon, 0, 56, -21, 10, 7, 77, 1.4, .32)
  box(black, 0, 55, -16, 5, 8, 69, .7, .33)
  box(black, 0, 34, 27, 17, 9, 35, 2, .81)
  for (let i = 0; i < 5; i++) box(i ? alloy : highlight, 0, 40 - 4 * i, 28 + 4 * i, 16, 2.2, 4, .6, .71)
  box(black, 0, 61, -147, 34, 9, 21, 3)
  loop(piece, carbon, 72, -147, 10, 5, 13)
  disc(amber, 0, 72, -141, 4, 5, 12)
  box(black, 0, -53, 104, 25, 8, 41, 3, .78)
  box(plate, 0, -51, 106, 17, 6, 39, 3, .78)
}

function frenzy(g) {
  const { piece, box, panel, disc } = g
  const y = compactDecks.frenzy
  shell(piece, plate, [
    [-337, 31, -29, 33, 9], [-321, 40, -38, 46, 9], [-277, 44, -47, 50, 10],
    [-165, 44, -49, 50, 10], [-143, 42, -47, y, 12], [21, 42, -47, y, 12], [64, 36, -37, 43, 8],
  ])
  shell(piece, slate, [
    [-315, 45, -14, 44, 9], [-288, 50, -16, 54, 10], [-165, 50, -16, 54, 10], [-120, 44, -13, 42, 8],
  ])
  // The extended lower silhouette has its own crease and stepped end.
  panel(plate, 0, 54, [[-230, -16], [-202, -162], [-124, -155], [-146, -42], [-186, -21]], 5)
  panel(carbon, 0, 45, [[-194, -146], [-170, -296], [-113, -283], [-131, -137]], 3)
  panel(black, 0, 49, [[-174, -280], [-172, -299], [-106, -289], [-109, -270]], 3)
  for (const s of sides) {
    panel(carbon, 32 * s, 3, [[-211, -52], [-195, -148], [-140, -143], [-151, -50]], 2)
    panel(plate, 35 * s, 3, [[-206, -58], [-191, -136], [-158, -133], [-164, -55]], 1)
    box(black, 36 * s, -124, -140, 7, 30, 16, 2, -.15)
    box(alloy, 40 * s, -123, -143, 2, 24, 9, 1, -.15)
    panel(plate, s * 44, 3, [[-308, -14], [-259, 10], [19, 8], [-18, -37], [-257, -35]], 2)
    panel(black, s * 49, 3, [[-290, 1], [-292, 24], [-222, 28], [-173, 19], [-163, 1]], 2)
    box(black, s * 49, 21, -186, 5, 13, 113, 2)
    box(alloy, s * 52, 29, -185, 1, 2, 110)
    disc(seam, s * 58, 14, -226, 14, 21, 16, true)
    disc(slate, s * 69, 14, -226, 14, 4, 16, true)
    disc(carbon, s * 71, 14, -226, 12, 2, 16, true)
    box(black, s * 44, 22, -115, 4, 7, 83, 1)
    panel(carbon, 46 * s, 3, [[-118, -31], [-116, -7], [-72, 1], [-10, -26]], 2)
    stud(g, s, 49, -20, -94, 13)
    box(slate, 54 * s, -17, -75, 10, 13, 34, 1)
    for (let i = 0; i < 4; i++) box(alloy, 60 * s, -17, -84 + 6 * i, 2, 10, 2, 0, -.36)
    panel(slate, s * 37, 17, [[-146, 28], [-74, 54], [14, 54], [65, 5], [46, -33], [-40, -25]], 3)
    panel(plate, s * 49, 4, [[-103, 28], [-82, 39], [5, 40], [42, 6], [-77, 12]], 1)
    box(alloy, s * 50, 43, -42, 1.5, 2, 87)
    stud(g, s, 51, -4, -80, 9)
    box(black, s * 55, -6, -69, 11, 10, 29, 1)
    box(plate, s * 54, -23, -82, 8, 23, 16, 2)
    stud(g, s, 59, -20, -82, 7)
    box(alloy, s * 61, -3, -69, 1, 2, 26)
    for (const z of [-309, -289]) box(black, s * 47, 34, z, 5, 20, 7, 1, .22)
  }
  shell(piece, slate, [[-311, 18, 34, 51, 6], [-247, 31, 37, 60, 8],
    [-163, 31, 39, 61, 7], [-120, 23, 42, 52, 3]])
  box(plate, 0, 60, -210, 39, 4, 77, 1)
  for (const z of [-231, -218, -184]) box(carbon, 0, 60, z, 57, 5, 4, .7)
  for (const s of sides) box(slate, 36 * s, 6, -324, 10, 12, 18, 2)
  box(plate, 0, 62, -284, 17, 22, 22, 2)
  box(amber, 0, 69, -273, 5, 9, 2)
  shell(piece, slate, [[-72, 40, 24, 53, 7], [-25, 45, -27, 60, 9], [31, 44, -44, 58, 11],
    [61, 42, -47, 30, 12], [82, 39, -36, 1, 12], [83, 34, -32, -12, 10]])
  shell(piece, plate, [[-49, 23, 51, 62, 5], [-23, 25, 50, 79, 7], [24, 24, 51, 77, 6]])
  box(amber, 0, 68, 24, 4, 12, 2, 1, -.15)
  box(carbon, 0, 14, 74, 39, 53, 6, 3, -.58)
  box(plate, 0, 12, 78, 34, 43, 4, 2, -.58)
  box(0xa35137, 0, 30, 70, 31, 2.4, 4, .7, -.58)
  box(carbon, 0, 4, 85, 29, 3, 3, .9, -.58)
}

function ghost(g) {
  const { piece, box, panel } = g
  const y = compactDecks.ghost
  // A flat-topped shroud with a dark interrupted line at the collar.
  shell(piece, slate, [[-510, 22, -22, 24, 10], [-499, 26, -27, 31, 12],
    [-361, 28, -32, 31, 11], [-333, 28, -32, 31, 10], [-314, 25, -26, 28, 11]])
  shell(piece, black, [[-332, 29, -33, 32, 11], [-313, 28, -31, 31, 11], [-292, 25, -27, 26, 8]])
  shell(piece, alloy, [[-342, 28, -33, 32, 11], [-332, 29, -33, 32, 11]])
  for (const s of sides) {
    panel(plate, s * 26, 3, [[-495, -12], [-479, 15], [-357, 15], [-351, -19]], 1)
    box(alloy, s * 28, 14, -415, 1, 2, 108)
  }
  shell(piece, slate, [
    [-302, 31, -32, 35, 12], [-268, 36, -44, 48, 12], [-143, 40, -58, 47, 13],
    [48, 41, -49, 48, 12], [78, 35, -41, 42, 10],
  ])
  shell(piece, satin, [
    [-271, 17, 31, 44, 6], [-177, 26, 28, y, 7], [35, 26, 28, y, 7], [64, 19, 24, 42, 8],
  ])
  for (const s of sides) {
    panel(carbon, s * 37, 3, [[-245, 18], [-214, 27], [-49, 28], [15, -4], [-126, -6], [-208, 4]], 1)
    panel(plate, s * 39, 2, [[-216, 18], [-197, 21], [-65, 21], [-45, 8], [-155, 8]])
    box(alloy, 40 * s, 20, -133, 2, 1.8, 119)
    panel(seam, s * 37, 4, [[-201, -4], [-18, -12], [3, -28], [-148, -23]], 1)
    for (let i = 0; i < 8; i++) {
      const z = 47 - 9 * i
      box(carbon, s * 41, 7, z, 4, 41, 4, .5, -.3)
      box(alloy, s * 43, 7, z - 2, 1.4, 40, 1.3, 0, -.3)
    }
    stud(g, s, 42, -22, -50, 6)
    panel(carbon, s * 41, 10, [[-142, -24], [-49, -20], [14, -21], [12, -39], [-137, -41]], 2)
    panel(plate, s * 47, 5, [[-141, -26], [-57, -24], [-63, -36], [-125, -38]], 1)
    for (let i = 0; i < 4; i++) box(alloy, 51 * s, -30 - 3 * i, -84, 3, 1.3, 27)
    stud(g, s, 49, -35, 7, 14)
    // A thin offset chamfer continues around the back.
    shell(piece, slate, [[-244, 3, 37, 43, 2], [-167, 3, 42, 48, 2], [23, 3, 42, 48, 2]], 21 * s)
    panel(black, 19 * s, 13, [[-42, 47], [6, 61], [37, 61], [56, 45], [16, 40]], 2)
    box(carbon, 19 * s, 54, 47, 13, 16, 5, 1, -0.87)
    box(enamel, 19 * s, 56, 49, 6, 3, 2, 0, -0.87)
  }
  box(carbon, 0, 54, -241, 11, 20, 21, 2)
  box(amber, 0, 62, -230, 6, 7, 2, 1)
  shell(piece, plate, [[37, 40, -41, 48, 12], [66, 40, -49, 44, 11], [97, 34, -40, 21, 11],
    [110, 30, -36, -12, 8]])
  shell(piece, carbon, [[56, 21, -28, 43, 10], [82, 22, -22, 31, 6], [106, 22, -20, 1, 6]])
  for (let i = 0; i < 7; i++) box(i === 6 ? satin : slate, 0, 20 - i * 5, 94 + i * 2.6, 33, 3, 5, .8, -.46)
  box(amber, 0, 30, 86, 8, 8, 6, 1, -.46)
  box(carbon, 0, -12, 111, 38, 6, 3, 1)
  shell(piece, carbon, [[74, 32, -51, -22, 11], [101, 30, -49, -19, 8], [115, 25, -39, -19, 9]])
  shell(piece, plate, [[-213, 35, -80, -31, 6], [-169, 37, -83, -25, 7], [-132, 36, -63, -28, 5]])
  for (let i = 0; i < 3; i++) box(plate, 0, -80, -195 + 19 * i, 68, 11, 12, 3)
  for (const s of sides) {
    box(carbon, 22 * s, 8, 100, 5, 45, 7, 2, -.47)
    box(satin, 24 * s, 9, 103, 2, 42, 3, .7, -.47)
  }
  box(bronze, 0, 53, -93, 29, 3, 42, .8)
  box(alloy, 0, 55, -93, 26, 2, 40, .7)
}

// No independent take for this portrait. Keep the existing shop silhouette.
function bandit(g) {
  const { piece, box, panel, disc } = g
  const y = compactDecks.bandit
  shell(piece, carbon, [
    [-375, 30, -16, 29, 13], [-345, 40, -33, 37, 14], [-212, 43, -51, 38, 12],
    [33, 41, -44, 33, 12], [60, 36, -34, 32, 11],
  ])
  shell(piece, satin, [
    [-348, 28, 14, 38, 6], [-285, 41, 3, y, 17], [-51, 41, -3, y, 14],
    [-11, 40, 5, 67, 10], [39, 39, 10, 62, 12], [63, 31, 15, 46, 10],
  ])
  shell(piece, black, [[-284, 17, 59, 66, 3], [-245, 22, 59, 68, 3], [-143, 22, 59, 68, 3]])
  box(carbon, 0, 68, -192, 25, 2, 93)
  box(black, 0, 68, -269, 12, 12, 23, 2)
  box(amber, 0, 71, -257, 6, 6, 1.5, 0.7)
  for (const s of sides) {
    panel(carbon, 42 * s, 4, [[-219, 18], [-112, 16], [-70, -16], [-141, -39], [-205, -30]], 2)
    panel(seam, 44 * s, 4, [[-183, 11], [-130, 9], [-108, -13], [-151, -34], [-183, -19]], 1)
    stud(g, s, 47, -10, -158, 16)
    for (let i = 0; i < 3; i++)
      panel(black, s * 41, 4, [[-14, 9], [-35, 49], [-24, 49], [-2, 9]].map(([z, h]) => [z - 27 * i, h]), 1)
    panel(carbon, s * 41, 3, [[-271, 24], [-248, 43], [-117, 43], [-102, 26], [-204, 20]])
    box(bronze, s * 43, 33, -186, 3, 5, 100)
    box(amber, s * 45, 33, -151, 1.5, 3, 19)
    panel(black, s * 24, 16, [[-66, 59], [-32, 79], [28, 74], [57, 47], [-20, 49]], 2)
    panel(carbon, s * 34, 3, [[-55, 60], [-27, 73], [23, 69], [40, 51], [11, 53]], 1)
    box(black, s * 24, 64, 41, 18, 24, 6, 2, -0.82)
    box(amber, s * 24, 68, 42, 9, 4, 2, 0, -0.82)
  }
  shell(piece, carbon, [[27, 39, -38, 58, 10], [58, 41, -36, 45, 11], [78, 34, -31, 35, 8]])
  shell(piece, seam, [[73, 28, -24, 37, 7], [81, 26, -18, 34, 6]])
  shell(piece, slate, [[80, 21, -12, 32, 5], [85, 18, -10, 30, 5]])
  disc(black, 0, 14, 85, 11, 4, 20)
  disc(bronze, 0, 14, 87, 8, 3, 20)
  disc(amber, 0, 14, 89, 5, 2, 16)
  for (const s of sides) {
    box(carbon, 25 * s, -5, 82, 5, 26, 6, 2)
    box(amber, s * 13, 73, 13, 7, 3, 23, 0, 0, 0.46 * s)
    panel(slate, s * 42, 4, [[-321, 21], [-274, 52], [-197, 51], [-221, 43], [-270, 41], [-292, 24]], 1)
    box(alloy, s * 44, 45, -253, 1, 2, 32)
    box(carbon, s * 35, 13, 68, 7, 29, 13, 2, -.22)
    box(satin, s * 37, 17, 72, 3, 18, 8, 1, -.22)
    for (let i = 0; i < 3; i++) box(alloy, s * 17, 32 - 5 * i, 83, 5, 1.8, 5, .5)
  }
  box(satin, 0, -22, 85, 55, 9, 13, 3)
  for (let i = 0; i < 3; i++) box(carbon, 0, -18 - 4 * i, 91, 29, 2, 4)
}

function sheriff(g) {
  const { piece, box, panel, disc } = g
  const y = compactDecks.sheriff
  shell(piece, slate, [
    [-431, 30, -30, 47, 10], [-397, 37, -48, 57, 10], [-215, 37, -49, 57, 11], [-143, 43, -37, 56, 10],
  ])
  shell(piece, black, [
    [-185, 44, -36, 52, 9], [-72, 49, -53, 59, 15], [24, 46, -51, 57, 12], [47, 35, -34, 20, 12],
  ])
  disc(satin, 0, -4, -121, 62, 119, 26)
  for (const z of [-178, -66]) {
    disc(seam, 0, -4, z, 64, 14, 24)
    disc(carbon, 0, -4, z + 4, 64.5, 7, 24)
    disc(alloy, 0, -4, z - 4, 64.5, 2.5, 24)
  }
  for (let i = 0; i < 6; i++) {
    const a = Math.PI * i / 3
    box(plate, 60 * Math.cos(a), -4 + 60 * Math.sin(a), -120, 6, 31, 70, 2, 0, 0, a)
    box(slate, 63 * Math.cos(a), -4 + 63 * Math.sin(a), -120, 3, 24, 64, 1, 0, 0, a)
  }
  shell(piece, slate, [[-419, 20, 33, 48, 5], [-385, 25, 37, y, 7], [-25, 25, 36, y, 7], [24, 22, 29, 50, 7]])
  box(black, 0, y, -263, 25, 4, 234, 1)
  box(alloy, 0, y + 2, -263, 9, 2, 232)
  box(black, 0, y + 6, -369, 11, 15, 24, 2)
  box(amber, 0, y + 12, -357, 6, 6, 3)
  for (const s of sides) {
    panel(slate, s * 37, 4, [[-403, 15], [-364, 43], [-231, 43], [-196, 23], [-221, 7], [-365, 4]], 1)
    panel(carbon, s * 40, 3, [[-387, 45], [-234, 44], [-260, 32], [-369, 33]])
    box(alloy, s * 42, 31, -313, 1, 2, 121)
    panel(plate, s * 36, 4, [[-392, -14], [-215, -17], [-235, -37], [-359, -34]], 1)
    panel(satin, s * 55, 28, [[-183, 11], [-172, 39], [-105, 39], [-84, 27],
      [-76, -36], [-96, -55], [-177, -47]], 9)
    panel(satin, s * 71, 5, [[-184, 11], [-175, 35], [-107, 36], [-96, 18], [-102, -46], [-179, -41]], 4)
    shell(piece, alloy, [[-126, 5, -47, 41, 5], [-108, 6, -45, 39, 5],
      [-97, 5, -37, 26, 5], [-89, 3, -25, 18, 3]], s * 69)
    stud(g, s, 74, 24, -170, 4)
    panel(carbon, s * 46, 9, [[-66, 38], [-18, 54], [37, 44], [48, -45], [-59, -45]], 4)
    panel(carbon, s * 52, 7, [[-54, 27], [-45, 35], [-12, 35], [-5, -26], [-51, -24]], 4)
    for (let i = 0; i < 6; i++) box(alloy, s * 57, 25 - 7 * i, -32, 7, 4, 23, 1, .23)
    // The long polished bevel continues around the deep shadow at the back.
    shell(piece, satin, [[-53, 18, -34, 59, 9], [-14, 19, -45, 82, 12], [23, 15, -53, 84, 9],
      [39, 15, -56, 65, 7], [66, 13, -47, 27, 9], [96, 13, -40, 11, 9],
      [115, 12, -39, -2, 6], [123, 11, -34, -18, 5]], 32 * s)
    shell(piece, alloy, [[21, 3, 76, 82, 2], [39, 3, 56, 64, 2], [64, 3, 22, 28, 2],
      [96, 3, 6, 11, 2], [115, 3, -9, -3, 2]], 21 * s)
    stud(g, s, 46, 47, 5, 5)
    stud(g, s, 46, -20, 72, 6)
  }
  shell(piece, seam, [[13, 25, -34, 75, 9], [30, 23, -34, 66, 9],
    [65, 22, -30, 11, 8], [105, 23, -30, -1, 6], [121, 19, -33, -19, 4]])
  shell(piece, slate, [[31, 12, -11, 47, 9], [56, 15, -10, 42, 12], [78, 15, -12, 25, 12],
    [91, 15, -13, 5, 8], [110, 14, -17, -1, 5]])
  disc(black, 0, 15, 78, 12, 6, 22)
  loop(piece, highlight, 15, 81, 12, 9, 5)
  for (let i = 0; i < 5; i++) box(i ? slate : alloy, 0, 8 - i * 3, 90 + 5 * i, 25, 2, 5, .7, -.48)
  shell(piece, plate, [[-53, 31, 61, 87, 5], [-16, 36, 58, 102, 8], [22, 34, 52, 98, 8]])
  disc(carbon, 0, 98, 23, 11, 5, 24)
  loop(piece, 0xbc742a, 98, 26, 10, 7, 4)
  shell(piece, satin, [[20, 29, 54, 86, 8], [32, 28, 49, 79, 7], [41, 25, 45, 64, 7]])
  disc(black, 0, 53, 42, 14, 3, 24)
  disc(carbon, 0, 50, 45, 11, 4, 24)
  shell(piece, plate, [[34, 40, -64, -30, 7], [81, 45, -53, -24, 9], [123, 47, -36, -20, 6],
    [135, 38, -28, -22, 3]])
  for (let i = 0; i < 5; i++) box(black, 0, -37 - 5 * i, 123 - 6 * i, 68 - 6 * i, 5, 9, 1, -.41)
}

const designs = { classic, shorty, frenzy, ghost, bandit, sheriff }
export function compactShell(id, g) {
  handle(g, id)
  designs[id](g)
}
