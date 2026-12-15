import { curved, loop, shell } from './shell.js'

const ink = 0x10131a, black = 0x1b1f25, shadow = 0x252933
const slate = 0x333844, graphite = 0x414754, edge = 0x606572
const sides = [-1, 1]

// The Judge has a continuous, high shoulder. The inset at each side is
// formed by the gap between the upper shell and a second, lower sweep.
export function judgeBody({ piece, box, panel, disc }) {
  curved(piece, 0x3d414d, [[-762,30,1,80,18], [-747,43,-7,98,20],
    [-696,48,-5,101,18], [-338,52,4,116,20], [-289,54,6,118,19]])
  shell(piece, shadow, [[-770,31,-31,12,12], [-745,43,-53,8,11],
    [-381,47,-61,8,14], [-312,48,-62,28,15]])
  shell(piece, slate, [[-764,35,-57,-11,17], [-726,47,-92,-7,19],
    [-409,50,-93,-4,19], [-388,47,-83,-8,15]])
  disc(black, 0, 45, -759, 32, 20, 24)
  disc(ink, 0, 45, -770, 25, 4, 24)

  // Long bevel with a step on both sides at the start of the back plate.
  shell(piece, graphite, [[-408,46,-86,9,8], [-385,54,-99,13,12],
    [-341,56,-104,18,11], [-317,57,-110,101,16],
    [-294,58,-110,117,18], [-132,58,-108,130,22], [-89,58,-104,133,24],
    [-65,57,-83,39,14], [48,52,-69,22,16], [128,48,-61,1,17],
    [315,45,-62,-14,17], [386,40,-135,-12,18], [439,38,-168,-10,17]])
  curved(piece, slate, [[-110,45,11,122,17], [-90,51,12,135,21],
    [-36,51,14,136,19], [37,48,8,131,17], [119,47,-6,106,19],
    [158,45,-15,100,18], [354,43,-19,88,17], [435,39,-24,63,14]])
  shell(piece, black, [[121,37,76,102,11], [132,46,63,108,17],
    [185,48,60,106,20], [361,47,46,98,17], [414,43,36,86,14], [437,36,32,62,12]])
  shell(piece, black, [[416,37,-164,54,9], [433,48,-173,67,13], [451,47,-172,58,12]])
  shell(piece, ink, [[-443,20,93,109,7], [-384,23,103,120,8],
    [-302,22,106,121,8], [-268,17,106,118,5]])
  shell(piece, slate, [[-437,15,98,111,5], [-393,19,107,122,6], [-310,18,106,122,6]])

  for (const s of sides) {
    // Narrow, open, swept frame on the far end.
    panel(shadow, s * 34, 7, [[-748,1], [-865,14], [-842,83], [-746,83],
      [-746,75], [-835,75], [-853,21], [-748,11]], 2)
    for (let i = 0; i < 4; i++) {
      const z = -686 + i * 32, x = s * (48 + i * .37)
      panel(edge, x, 4, [[z,24], [z+1,79], [z+6,88], [z+17,90],
        [z+20,77], [z+18,24], [z+12,17], [z+5,17]], 1.5)
      panel(slate, x + s * 3, 2, [[z+5,22], [z+6,79], [z+10,85],
        [z+16,82], [z+15,25], [z+10,20]], 1)
    }
    panel(shadow, s * 49, 5, [[-728,-23], [-420,-21], [-423,-79], [-713,-79]], 3)
    for (let j = 0; j < 6; j++) {
      const z = -708 + j * 44
      panel(black, s * 52, 3, [[z,-80], [z+8,-43], [z+15,-39],
        [z+21,-42], [z+15,-82]], 1)
    }
    panel(slate, s * 58, 4, [[-264,80], [-244,91], [-147,94], [-136,81],
      [-137,61], [-148,56], [-254,53], [-264,64]], 2)
    panel(0x2b3039, s * 61, 2, [[-257,78], [-246,85], [-150,88], [-142,82],
      [-143,64], [-151,61], [-249,59], [-257,65]], 1)
    panel(graphite, s * 50, 9, [[-109,23], [-32,11], [62,-2], [119,-22],
      [339,-39], [369,-66], [129,-59], [54,-40], [-70,-29], [-114,-20]], 3)
    disc(black, s * 52, 30, -57, 10, 5, 16, true)
    disc(0x927e6f, s * 55, 30, -57, 6, 3, 16, true)
    panel(black, s * 55, 10, [[-143,-42], [-77,-55], [-59,-81], [-130,-102]], 4)
    panel(0x4a4140, s * 63, 4, [[-139,-48], [-80,-59], [-75,-69], [-129,-85]], 2)
    panel(shadow, s * 48, 9, [[109,26], [122,33], [180,29], [200,1],
      [195,-14], [131,-9]], 3)
    for (let i = 0; i < 2; i++)
      box(ink, s * 54, 8, 142 + i * 21, 4, 27, 11, 1, -.47)
  }

  // Asymmetric folded plate. Its thin lip is prominent when viewed from above.
  panel(ink, -59, 12, [[-373,-15], [-358,-4], [-184,-10], [-176,-31],
    [-189,-70], [-360,-57]], 4)
  panel(0x403f42, -69, 13, [[-365,-19], [-350,-12], [-193,-17],
    [-186,-52], [-201,-62], [-361,-54]], 4)
  box(0x252933, -101, -66, -277, 82, 12, 171, 4, .05, 0, .36)
  box(black, -103, -60, -279, 17, 4, 86, 1.5, .05, 0, .36)

  // Two shallow arcs run across the curved crown, not through it.
  for (const [color, z, y, d] of [[graphite, 14, 136, 6], [0x8c4925, 23, 134, 3]]) {
    shell(piece, color, [[z-3,24,y-9,y-1,4], [z,29,y-8,y+1,4], [z+d,27,y-7,y,3]])
  }
}

// The open rim and its red inlays share a single local frame with the
// animated cell. No duplicate colour or silhouettes remain on the body.
export function judgeCell({ box, disc }) {
  const y = -50, z = -72
  disc(black, 0, y, z, 94, 148, 36)
  for (const s of sides) {
    disc(shadow, 0, y, z+s*78, 139, 27, 48)
    disc(graphite, 0, y, z+s*86, 140, 6, 48)
    disc(black, 0, y, z+s*96, 127, 11, 48)
    disc(slate, 0, y, z+s*103, 91, 7, 32)
    disc(ink, 0, y, z+s*108, 44, 8, 24)
    disc(graphite, 0, y, z+s*113, 28, 6, 24)
  }
  for (let i = 0; i < 12; i++) {
    const angle = Math.PI * (i + .5) / 6
    const x = 104 * Math.cos(angle), v = y + 104 * Math.sin(angle)
    disc(0x652024, x, v, z-12, 26, 109, 20)
    disc(0xab6424, x, v, z+52, 26, 28, 20)
  }
  box(shadow, 0, y+123, z, 71, 70, 144, 6)
}

export function judgeCrest({ piece, panel, disc, box }) {
  // Three separate stations stay visible at grazing angles.
  for (const s of sides) {
    panel(slate, s * 16, 6, [[-725,97], [-716,163], [-708,166],
      [-696,163], [-684,99]], 2)
    panel(slate, s * 40, 13, [[-137,127], [-121,209], [-113,216],
      [-81,216], [-74,210], [-32,134], [-39,131]], 3)
    panel(black, s * 48, 3, [[-111,189], [-89,185], [-67,150],
      [-71,146], [-82,148], [-105,168]], 1)
    disc(shadow, s * 49, 181, -105, 12, 10, 16, true)
    disc(ink, s * 56, 181, -105, 7, 5, 16, true)
  }
  box(shadow, 0, 121, -705, 31, 45, 22, 4)
  box(shadow, 0, 146, -705, 7, 19, 10, 2)
  shell(piece, shadow, [[-459,23,105,118,4], [-429,27,107,129,5],
    [-409,26,109,126,5], [-391,18,109,119,4]])
  panel(slate, 0, 16, [[-441,117], [-435,167], [-420,168],
    [-409,130], [-401,119]], 2)
  disc(ink, 0, 125, -407, 5, 6, 12)
  box(ink, 0, 135, -79, 87, 9, 83, 3)
  box(black, 0, 164, -74, 74, 57, 40, 5, -.34)
  box(shadow, 0, 165, -54, 64, 51, 9, 4, -.34)
  box(ink, 0, 171, -50, 15, 24, 7, 3, -.34)
  loop(piece, black, 206, -80, 13, 5, 18)
  loop(piece, shadow, 206, -70, 9, 5, 3)
}

export function buckyCrest({ piece, panel, disc, box }) {
  shell(piece, graphite, [[-328,23,37,61,7], [-306,40,34,71,10],
    [-226,41,38,70,8], [-188,24,48,66,7], [-172,18,47,59,5]])
  shell(piece, black, [[-287,31,62,81,6], [-247,35,65,85,7], [-213,31,64,84,7],
    [-209,29,66,80,5]])
  for (const s of sides) {
    panel(graphite, s * 36, 14, [[-310,54], [-294,109], [-285,116],
      [-254,116], [-219,64], [-226,56]], 3)
    panel(black, s * 44, 3, [[-284,68], [-280,98], [-273,103], [-268,99],
      [-259,72], [-264,66], [-279,65]], 1)
    panel(slate, s * 46, 1, [[-280,70], [-276,95], [-273,97], [-270,95],
      [-264,70]], .5)
    disc(ink, s * 19, 104, -241, 8, 21, 16)
    disc(0xb57429, s * 19, 104, -230, 4, 3, 16)
  }
  box(ink, 0, 89, -247, 61, 22, 19, 4)
  box(slate, 0, 80, -217, 56, 6, 14, 2)
  loop(piece, black, 106, -233, 15, 9, 13)
  loop(piece, edge, 106, -226, 11, 9, 2)
}
