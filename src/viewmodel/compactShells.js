import { shell, loop } from './shell.js'

// The silhouettes share the same glove and animation space. The front edge
// is also the origin of the short-lived flare in the first-person rig.
export const compactLengths = { classic: 315, shorty: 480, frenzy: 337, ghost: 510, bandit: 375, sheriff: 431 }
// Height of the inset on the top plane at the hand-off anchor.
export const compactDecks = { classic: 54, shorty: 58, frenzy: 49, ghost: 50, bandit: 65, sheriff: 68 }

const seam = 0x10141c, black = 0x1e232d, carbon = 0x303744, slate = 0x444b57
const alloy = 0x5c6571, silver = 0xb8bdc4, amber = 0xe7a362
const bronze = 0x856a56, enamel = 0xe6dcc5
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
  const wrap = id === 'shorty' || id === 'sheriff'
  shell(piece, black, [[40, 38, -58, -17, 10], [67, 37, -48, -15, 9], [79, 27, -40, -22, 8]])
  shell(piece, wrap ? seam : carbon, [[72, 29, -43, -20, 8], [81, 26, -39, -24, 6]])
  if (wrap) {
    for (let i = -3; i <= 3; i++) box(carbon, 6 * i, -31, 81, 3, 12, 3, 0, 0, 0, 0.27)
  } else {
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
  shell(piece, black, [
    [-306, 28, -23, 9, 7], [-278, 34, -33, 9, 7], [-174, 35, -35, 10, 6],
    [-132, 39, -48, 10, 6], [36, 40, -52, 8, 6], [66, 31, -38, 2, 9],
  ])
  shell(piece, slate, [
    [-315, 27, -3, 28, 8], [-302, 37, -6, 44, 11], [-238, 41, -6, y, 13],
    [38, 41, -6, y, 13], [60, 39, -3, 51, 12], [69, 32, 2, 43, 8],
  ])
  // Flush stripe and stepped shoulders with an open notch in the trailing edge.
  shell(piece, carbon, [[-238, 20, 50, 55, 2], [-220, 24, 50, 56, 2], [-138, 24, 50, 56, 2]])
  shell(piece, carbon, [[-68, 24, 50, 56, 2], [36, 24, 50, 56, 2]])
  box(black, 0, 56, -185, 26, 2, 88)
  box(black, 0, 56, 7, 28, 3, 75)
  box(black, 0, 52, -267, 13, 11, 23, 2, -0.14)
  box(enamel, 0, 56, -255, 6, 5, 2, 0.9)
  for (const s of sides) {
    panel(carbon, 40 * s, 3, [[-245, 32], [-120, 32], [-92, 2], [-261, 2]], 1)
    box(alloy, s * 41.5, 30, -182, 1.7, 1.6, 117)
    panel(seam, 39 * s, 5, [[-244, -8], [-203, -14], [-54, -15], [-39, -8]])
    for (let i = 0; i < 6; i++) {
      const z = 42 - i * 13
      box(black, s * 41, 20, z, 4, 38, 6.5, 1, -0.34)
      box(alloy, s * 43, 20, z + 3, 1, 35, 1.4, 0, -0.34)
    }
    panel(carbon, 40 * s, 4, [[-127, -16], [-69, -17], [-43, -36], [-113, -34]], 1)
    stud(g, s, 43, -25, -94, 7)
    panel(black, s * 21, 15, [[-20, 51], [9, 66], [48, 67], [56, 49]], 2)
    panel(slate, s * 30, 2, [[-12, 51], [13, 62], [43, 62], [47, 51]], 1)
    box(black, 21 * s, 59, 52, 19, 19, 6, 2)
    disc(amber, 21 * s, 61, 55, 3.5, 3, 12)
  }
  // A deep vertical well and two narrow, downturned cheeks. The lit
  // ridges cross the recess only at its lower end.
  shell(piece, seam, [[57, 30, -14, 50, 7], [72, 25, -19, 46, 6]])
  for (const s of sides) {
    shell(piece, slate, [[45, 12, -25, 51, 7], [66, 11, -35, 47, 7],
      [77, 9, -30, 40, 6], [86, 7, -23, 11, 5]], s * 26)
    box(black, s * 17, 3, 79, 4, 44, 12, 1, -0.20)
  }
  disc(carbon, 0, 25, 72, 6, 3, 16)
  panel(carbon, 0, 20, [[67, 9], [76, 17], [85, 3], [98, 1], [101, -11], [87, -19], [67, -17]], 2)
  for (let i = 0; i < 4; i++) box(i ? slate : alloy, 0, -i * 3, 100, 22, 1.8, 4)
  shell(piece, black, [[58, 36, -46, -22, 7], [92, 30, -37, -19, 5]])
}

function shorty(g) {
  const { piece, disc, box, panel } = g
  const y = compactDecks.shorty
  shell(piece, carbon, [
    [-210, 59, -39, 42, 17], [-188, 65, -44, 49, 20], [-161, 66, -51, y, 22],
    [-70, 62, -52, y, 18], [15, 56, -51, 50, 19], [62, 38, -42, 31, 16],
  ])
  shell(piece, black, [[-201, 48, -53, -30, 8], [-115, 58, -61, -25, 12], [60, 34, -46, -22, 9]])
  for (const s of sides) {
    const x = s * 34
    disc(black, x, 3, -331, 33, 298, 24)
    for (const z of [-469, -257, -216]) {
      disc(seam, x, 3, z, 35, 11, 24)
      disc(slate, x, 3, z + 4, 35.6, 3, 24)
    }
    disc(carbon, x, 3, -230, 34.5, 28, 24)
    panel(black, s * 64, 4, [[-197, -21], [-187, 24], [-140, 31], [-85, 14], [-79, -12], [-142, -33]], 2)
    panel(slate, s * 67, 3, [[-183, -19], [-176, 13], [-144, 23], [-94, 9], [-90, -7], [-146, -25]], 1)
    stud(g, s, 70, -1, -153, 19)
    panel(black, s * 57, 6, [[-88, -32], [-66, 15], [6, 10], [16, -10], [-19, -37]], 2)
    panel(carbon, s * 61, 3, [[-78, -29], [-63, 8], [-6, 5], [7, -9], [-18, -30]], 1)
    for (let i = 0; i < 4; i++) box(slate, s * 63, -11, -56 + 11 * i, 3, 24, 4, 0, 0.36)
    shell(piece, black, [[-101, 12, 6, 54, 10], [-45, 21, -9, 56, 14],
      [-15, 21, -8, 51, 14], [3, 19, -5, 46, 12]], 39 * s)
    shell(piece, slate, [[-145, 13, 31, 55, 8], [-61, 18, 23, 60, 11],
      [-28, 19, 16, 58, 8], [-5, 16, 6, 51, 8]], 39 * s)
    shell(piece, black, [[-12, 19, -10, 51, 10], [6, 18, -13, 48, 9]], 39 * s)
  }
  box(carbon, 0, 29, -338, 28, 21, 254, 5)
  box(slate, 0, 39, -338, 14, 4, 240)
  box(black, 0, 41, -338, 6, 2, 240)
  box(amber, 0, 44, -445, 7, 7, 12, 2)
  box(black, 0, -40, -317, 104, 46, 198, 13)
  for (let i = 0; i < 6; i++) box(carbon, 0, -40, -365 + i * 21, 110, 54, 11, 4)
  // Continue the centre spine towards the wrist with a broad curved
  // saddle. Both shoulders remain visible above the supporting hand.
  shell(piece, slate, [[-87, 36, 4, 60, 14], [-35, 41, -32, 63, 18],
    [21, 40, -58, 57, 15], [64, 39, -75, 40, 15], [112, 37, -107, 12, 17],
    [164, 34, -135, -26, 17], [177, 29, -139, -43, 15]])
  shell(piece, black, [[-50, 16, 56, 66, 4], [-15, 19, 52, 66, 6], [14, 10, 46, 62, 5],
    [62, 10, 27, 46, 4], [88, 13, 21, 32, 5]])
  box(alloy, 0, 55, 38, 6, 4, 51, 1, 0.34)
  for (let i = 0; i < 4; i++) box(carbon, 0, 46 - 4 * i, 67 + 7 * i, 22, 6, 5, 1, 0.5)
  box(black, 0, 61, -147, 34, 8, 21, 4)
  loop(piece, carbon, 74, -147, 14, 7, 12)
  disc(amber, 0, 75, -154, 4, 3, 12)
  box(carbon, 0, -12, 146, 26, 7, 43, 3, 0.62)
}

function frenzy(g) {
  const { piece, box, panel } = g
  const y = compactDecks.frenzy
  shell(piece, black, [
    [-337, 31, -29, 33, 9], [-321, 40, -38, 46, 9], [-277, 44, -47, 50, 10],
    [-165, 44, -49, 50, 10], [-143, 42, -47, y, 12], [21, 42, -47, y, 12], [64, 36, -37, 43, 8],
  ])
  shell(piece, carbon, [
    [-315, 45, -14, 44, 9], [-288, 50, -16, 54, 10], [-165, 50, -16, 54, 10], [-120, 44, -13, 42, 8],
  ])
  panel(black, 0, 57, [[-303, -38], [-290, -112], [-240, -121], [-191, -43]], 5)
  for (const s of sides) {
    panel(carbon, 34 * s, 3, [[-285, -55], [-275, -101], [-246, -105], [-214, -55]], 1)
    for (let i = 0; i < 3; i++) box(black, 36 * s, -64 - i * 13, -256 - i * 4, 3, 6, 53 - i * 7)
    panel(slate, 44 * s, 3, [[-142, 0], [-101, 37], [24, 35], [52, -4], [13, -26], [-70, -25]], 2)
    panel(black, 47 * s, 3, [[-123, 6], [-97, 30], [-18, 30], [5, 1], [-23, -9], [-86, -9]], 1)
    panel(carbon, 49 * s, 2, [[-110, 8], [-93, 24], [-38, 24], [-18, 4], [-83, -2]])
    for (let i = 0; i < 5; i++) {
      box(seam, 50 * s, 14, -278 + i * 24, 4, 31, 15, 2, -0.43)
      box(slate, 52 * s, 14, -270 + i * 24, 2, 30, 2, 0, -0.43)
    }
    box(amber, 51 * s, 13, -69, 2, 4, 24)
    stud(g, s, 47, -7, 20, 7)
    panel(black, s * 31, 19, [[-125, 28], [-74, 54], [30, 54], [79, 9], [50, -38], [-44, -25]], 3)
    panel(slate, s * 43, 4, [[-111, 40], [-69, 48], [25, 48], [46, 28], [-58, 26]], 1)
  }
  shell(piece, slate, [[-311, 18, 34, 51, 6], [-247, 31, 37, 60, 8],
    [-163, 31, 39, 61, 7], [-120, 23, 42, 52, 3]])
  box(seam, 0, 60, -210, 39, 4, 74, 2)
  box(black, 0, 60, -284, 17, 18, 22, 2)
  box(amber, 0, 64, -273, 5, 9, 2)
  shell(piece, carbon, [[-72, 37, 24, 53, 7], [-25, 45, -27, 60, 9], [39, 46, -39, 58, 13],
    [76, 40, -37, 37, 13], [95, 31, -23, 4, 10]])
  shell(piece, black, [[-49, 27, 51, 63, 5], [-23, 30, 50, 75, 7], [24, 28, 51, 73, 6]])
  box(amber, 0, 65, 24, 4, 12, 2)
  shell(piece, seam, [[58, 21, -19, 37, 6], [77, 20, -17, 40, 7], [98, 17, -13, 7, 6]])
  box(slate, 0, 18, 91, 27, 32, 5, 2, -0.56)
  box(bronze, 0, 31, 83, 26, 3, 3)
  box(carbon, 0, -4, 98, 29, 8, 3, 2)
}

function ghost(g) {
  const { piece, box, disc, panel } = g
  const y = compactDecks.ghost
  for (const [z, r, span, tint] of [
    [-400, 25, 220, black], [-498, 26, 9, carbon], [-377, 25.5, 19, seam],
    [-364, 26, 4, slate], [-324, 27, 21, carbon], [-316, 27.5, 3, alloy], [-304, 27, 11, seam],
  ]) disc(tint, 0, 4, z, r, span, 24)
  shell(piece, black, [
    [-302, 28, -24, 24, 12], [-268, 34, -32, 41, 12], [-143, 39, -42, 44, 13],
    [37, 39, -49, 44, 13], [71, 31, -28, 36, 10],
  ])
  shell(piece, carbon, [
    [-271, 17, 31, 44, 6], [-177, 26, 28, y, 7], [35, 26, 28, y, 7], [64, 19, 24, 42, 8],
  ])
  for (const s of sides) {
    panel(carbon, s * 37, 3, [[-245, 18], [-214, 27], [-49, 28], [15, -4], [-126, -6], [-208, 4]], 1)
    panel(black, s * 39, 2, [[-216, 18], [-197, 21], [-65, 21], [-45, 8], [-155, 8]])
    box(alloy, 40 * s, 20, -133, 2, 1.8, 119)
    panel(seam, s * 37, 4, [[-201, -4], [-18, -12], [3, -28], [-148, -23]], 1)
    for (let i = 0; i < 6; i++) {
      const z = 29 - 10 * i
      box(seam, s * 39, 10, z, 4, 36, 5, 1, -0.54)
      box(slate, s * 41, 10, z - 2, 1.4, 35, 1.5, 0, -0.54)
    }
    stud(g, s, 39, -22, -50, 6)
    // A thin offset chamfer continues around the back.
    shell(piece, slate, [[-244, 3, 37, 43, 2], [-167, 3, 42, 48, 2], [23, 3, 42, 48, 2]], 21 * s)
    panel(black, 19 * s, 13, [[-42, 47], [6, 61], [37, 61], [56, 45], [16, 40]], 2)
    box(carbon, 19 * s, 54, 47, 13, 16, 5, 1, -0.87)
    box(enamel, 19 * s, 56, 49, 6, 3, 2, 0, -0.87)
  }
  box(black, 0, 46, -241, 10, 13, 21, 2)
  box(enamel, 0, 51, -230, 4, 4, 1.2)
  shell(piece, carbon, [[37, 37, -36, 46, 12], [59, 36, -37, 40, 11], [80, 29, -28, 30, 9]])
  shell(piece, seam, [[51, 21, -21, 37, 9], [82, 21, -22, 29, 6]])
  for (let i = 0; i < 6; i++)
    box(i === 5 ? slate : carbon, 0, 12 - i * 5, 83, 30, 3, 3, 0.8)
  box(amber, 0, 24, 83, 7, 7, 3, 1)
  box(black, 0, 10, -415, 10, 44, 146, 4)
  box(slate, 0, 31, -414, 6, 3, 142, 1)
}

function bandit(g) {
  const { piece, box, panel, disc } = g
  const y = compactDecks.bandit
  shell(piece, black, [
    [-375, 30, -16, 29, 13], [-345, 40, -33, 37, 14], [-212, 43, -51, 38, 12],
    [33, 41, -44, 33, 12], [60, 36, -34, 32, 11],
  ])
  shell(piece, slate, [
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
  }
}

function sheriff(g) {
  const { piece, box, panel, disc } = g
  const y = compactDecks.sheriff
  shell(piece, carbon, [
    [-431, 30, -20, 47, 10], [-397, 37, -34, 57, 10], [-215, 37, -39, 57, 11], [-143, 43, -20, 56, 10],
  ])
  shell(piece, black, [
    [-185, 44, -36, 52, 9], [-72, 49, -53, 59, 15], [31, 46, -51, 51, 12], [74, 35, -34, 33, 12],
  ])
  disc(slate, 0, -4, -121, 62, 119, 24)
  for (const z of [-178, -66]) {
    disc(seam, 0, -4, z, 64, 14, 24)
    disc(carbon, 0, -4, z + 4, 64.5, 7, 24)
    disc(alloy, 0, -4, z - 4, 64.5, 2.5, 24)
  }
  for (let i = 0; i < 6; i++) {
    const a = Math.PI * i / 3
    box(black, 61 * Math.cos(a), -4 + 61 * Math.sin(a), -120, 7, 32, 72, 3, 0, 0, a)
    box(carbon, 64 * Math.cos(a), -4 + 64 * Math.sin(a), -120, 3, 22, 64, 1, 0, 0, a)
  }
  shell(piece, slate, [[-419, 20, 33, 48, 5], [-385, 25, 37, y, 7], [-25, 25, 36, y, 7], [24, 22, 29, 50, 7]])
  box(black, 0, y, -263, 25, 4, 234, 1)
  box(alloy, 0, y + 2, -263, 9, 2, 232)
  box(black, 0, y + 6, -369, 11, 15, 24, 2)
  box(silver, 0, y + 10, -357, 6, 5, 2)
  for (const s of sides) {
    panel(slate, s * 37, 4, [[-403, 15], [-364, 43], [-231, 43], [-196, 23], [-221, 7], [-365, 4]], 1)
    for (let i = 0; i < 3; i++) {
      box(black, s * 40, 26, -344 + i * 40, 4, 14, 28, 1)
      box(alloy, s * 42, 19, -344 + i * 40, 1, 1.7, 25)
    }
    panel(black, s * 36, 4, [[-392, -5], [-215, -7], [-235, -27], [-359, -24]], 1)
    panel(carbon, s * 46, 4, [[-53, 25], [-23, 38], [27, 26], [38, -3], [17, -27], [-41, -34]], 1)
    stud(g, s, 50, -7, -17, 12)
    box(alloy, s * 48, 17, -7, 3, 2, 46)
    // Curved high shoulders frame a sweeping inset. Keeping the rim
    // separate leaves a dark channel that reads at a steep angle.
    shell(piece, slate, [[-75, 18, -34, 48, 9], [-46, 19, -45, 72, 12], [13, 14, -58, 78, 8],
      [37, 12, -56, 64, 8], [78, 12, -45, 13, 7], [99, 9, -39, -6, 6]], 29 * s)
    panel(black, s * 45, 6, [[-71, 50], [-44, 57], [-40, -28], [-54, -36], [-79, -9]], 2)
    panel(alloy, s * 49, 2, [[-63, 40], [-55, 44], [-54, -18], [-62, -9]])
  }
  shell(piece, seam, [[14, 22, 18, 63, 7], [43, 19, -18, 49, 8], [81, 18, -26, 3, 7],
    [98, 16, -28, -6, 5]])
  panel(carbon, 0, 23, [[21, 53], [35, 62], [54, 41], [77, 26], [95, 22], [94, 2], [59, -2]], 3)
  for (let i = 0; i < 4; i++) box(i ? slate : alloy, 0, 22 - 4 * i, 94 + 2 * i, 29, 3, 6, 0, -0.44)
  shell(piece, black, [[-47, 32, 61, 74, 5], [-22, 34, 52, 87, 9], [14, 32, 48, 86, 8]])
  loop(piece, bronze, 84, 15, 11, 6, 6)
  shell(piece, carbon, [[36, 37, -59, -18, 7], [79, 43, -56, -19, 9], [111, 41, -39, -15, 7]])
  for (let i = 0; i < 5; i++) box(seam, 0, -26 - 2.4 * i, 111, 62 - 5 * i, 1.4, 2)
}

const designs = { classic, shorty, frenzy, ghost, bandit, sheriff }
export function compactShell(id, g) {
  handle(g, id)
  designs[id](g)
}
