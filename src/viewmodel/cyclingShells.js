import { CylinderGeometry, Float32BufferAttribute, SphereGeometry } from 'three'
import { curved, shell } from './shell.js'

const ink = 0x10131a, black = 0x1c2028, shadow = 0x242931, carbon = 0x303642
const grey = 0x404754, trim = 0x59606b, amber = 0xdf9849
const sides = [-1, 1]

// Both pieces are authored in body space. The animation drives just one
// transform, keeping the seam, grooves and edge highlights together.
export function movingTrim(id, { piece, panel, disc }) {
  if (id === 'bucky') {
    curved(piece, shadow, [[-799,28,-71,-20,15], [-780,42,-89,-11,23],
      [-718,43,-88,-10,26], [-671,40,-83,-13,24], [-465,40,-83,-13,24],
      [-421,46,-87,-8,22], [-411,47,-88,-7,22], [-391,42,-74,-16,16]])
    shell(piece, black, [[-412,45,-84,-10,21], [-406,47,-89,-8,19], [-398,46,-87,-9,19]])
    // The ribs wrap around the underside, which turns towards the camera
    // during the red-token sequence. A narrow return keeps each lip dark.
    for (let i = 0; i < 10; i++) {
      const z = -675 + i * 22
      shell(piece, 0x292e36, [[z,40,-83,-15,24], [z+4,42,-85,-14,24],
        [z+14,42,-85,-14,24], [z+17,40,-83,-16,24]])
    }
    for (const s of sides) {
      panel(ink, s * 42, 3, [[-779,-32], [-764,-50], [-710,-50],
        [-694,-30], [-708,-26], [-773,-26]], 2)
      panel(carbon, s * 44, 1, [[-763,-47], [-712,-47], [-706,-42], [-758,-40]], 1)
      disc(black, s * 46, -43, -424, 6, 4, 12, true)
      disc(grey, s * 48, -43, -424, 3, 2, 12, true)
    }
  } else if (id === 'marshal') {
    panel(carbon, 0, 24, [[-161,-41], [-149,-109], [-137,-130], [-116,-139],
      [72,-139], [97,-127], [126,-54], [106,-51], [87,-109], [69,-121],
      [-111,-122], [-130,-107], [-139,-41]], 3)
    for (const s of sides) {
      panel(trim, s * 15, 1, [[-137,-126], [-112,-134], [72,-134], [85,-126],
        [67,-130], [-110,-131]], 0.4)
      disc(grey, s * 18, -45, -151, 12, 7, 16, true)
    }
  }
}

// Each silhouette has its own forward profile and rear contour. The top
// and side details are geometry so the inspection view can turn past them.
function farBead({ panel, disc }, z, y = 40) {
  panel(shadow, 0, 22, [[z-19,15], [z-10,y+1], [z+7,y+1], [z+24,16]], 2)
  disc(ink, 0, y, z, 7, 15, 16)
  disc(amber, 0, y, z + 8, 5, 4, 16)
}

// A low-frequency variation in the brass follows the curvature even as
// the directional highlight from the shared coating passes over it.
function brass(piece, z) {
  const shape = new CylinderGeometry(30, 30, 50, 40, 3)
  const { normal, position } = shape.attributes
  const dye = []
  for (let i = 0; i < normal.count; i++) {
    const x = normal.getX(i)
    const band = .49 + .16 * x + .82 * Math.exp(-((x + .71) ** 2) * 68)
      + .28 * Math.exp(-((x + .08) ** 2) * 49)
    const shade = band * (1 - .49 * (position.getY(i) / 25) ** 2)
    dye.push(.77 * shade, .255 * shade, .036 * shade)
  }
  shape.setAttribute('color', new Float32BufferAttribute(dye, 3))
  piece(shape, amber, 74, 43, z)
}

export function buckyBody(g) {
  const { piece, box, panel, disc } = g
  disc(carbon, 0, 0, -675, 23, 713, 28)
  disc(shadow, 0, -46, -664, 20, 671, 24)
  disc(black, 0, 0, -1017, 26, 36, 24)
  disc(ink, 0, 0, -1035, 18, 2, 24)
  disc(grey, 0, 0, -1004, 27, 5, 24)
  shell(piece, shadow, [[-986,25,-64,21,19], [-981,28,-72,28,22], [-956,28,-72,28,22], [-951,25,-64,21,19]])
  farBead(g, -960, 26)
  disc(black, 0, 0, -939, 25, 7, 24)
  disc(black, 0, -46, -938, 22, 8, 24)
  curved(piece, carbon, [[-964,9,11,26,5], [-861,10,19,26,4],
    [-755,14,15,28,6], [-721,21,4,29,8], [-590,24,2,34,9],
    [-490,33,-17,51,12], [-324,40,-51,59,16]])
  shell(piece, shadow, [[-701,9,18,30,5], [-589,12,17,36,6],
    [-490,15,36,53,6], [-336,13,40,59,6]])
  curved(piece, grey, [[-449,31,-63,29,14], [-419,43,-84,43,12], [-351,46,-90,54,14],
    [-280,47,-87,58,14], [-215,48,-87,61,19], [-170,49,-87,56,24],
    [-126,52,-92,41,30], [-95,54,-95,23,33], [-69,54,-97,3,36], [-61,53,-97,-2,35]])
  // The rear steps down in one long rounded arc. The centre tongue overlaps
  // the darker section while the raised side edges die away on either side.
  curved(piece, shadow, [[-86,49,-92,10,31], [-62,52,-96,-3,35], [-38,51,-99,-20,35],
    [25,51,-106,-33,35], [80,48,-108,-32,33], [108,47,-104,-19,31],
    [144,46,-93,-1,24], [173,45,-91,-2,20], [216,41,-105,-16,17]])
  curved(piece, black, [[-80,26,-30,7,9], [-66,27,-39,0,7], [-38,27,-43,-18,8],
    [-31,23,-41,-21,7]])
  curved(piece, grey, [[-84,28,-31,11,9], [-67,26,-39,3,7], [-40,25,-43,-15,8],
    [-35,22,-42,-17,6]])
  shell(piece, ink, [[-202,14,48,59,4], [-185,16,44,59,6], [-151,16,37,52,7],
    [-105,16,15,31,6], [-97,13,14,27,4]])
  curved(piece, 0x222638, [[-190,11,50,59,4], [-179,13,50,68,6], [-160,14,44,67,7],
    [-142,14,40,55,7], [-127,15,32,47,5], [-119,14,30,45,6], [-112,8,31,42,4]])
  piece(new CylinderGeometry(4,4,4,16), ink, 0, 31, -104, 0.5)
  piece(new CylinderGeometry(2.5,2.5,3,16), grey, 0, 32, -104, 0.5)
  box(black, 0, -17, -37, 26, 4, 7, 2, 0.43)
  box(0xa05b31, 0, -15, -36, 21, 2, 4, 1, 0.43)
  for (const s of sides) {
    panel(0x393f48, s * 45, 6, [[-416,17], [-268,12], [-181,-4], [-122,-27],
      [-111,-47], [-155,-69], [-231,-83], [-348,-86], [-411,-59]], 3)
    panel(carbon, s * 47, 4, [[-396,-46], [-283,-54], [-175,-72], [-256,-85],
      [-371,-83], [-395,-68]], 2)
    panel(black, s * 45, 6, [[-389,-71], [-262,-85], [-171,-78], [-202,-93],
      [-310,-97], [-376,-89]], 2)
    panel(0x695348, s * 50, 2, [[-374,-77], [-278,-87], [-221,-87],
      [-252,-92], [-326,-90], [-372,-84]], 1)
    panel(ink, s * 55, 9, [[-114,-41], [-94,-46], [-109,-117], [-129,-111]], 4)
    panel(grey, s * 62, 3, [[-112,-45], [-99,-48], [-109,-103], [-115,-102],
      [-123,-92]], 2)
    disc(black, s * 51, -65, -335, 9, 5, 16, true)
    disc(grey, s * 54, -65, -335, 6, 2, 16, true)
    disc(shadow, s * 51, -41, -171, 8, 5, 16, true)
    disc(trim, s * 54, -41, -171, 5, 2, 16, true)
    panel(carbon, s * 45, 6, [[86,-58], [147,-20], [181,-22], [202,-31],
      [190,-47], [129,-72]], 3)
  }
  box(ink, 0, -88, -278, 67, 18, 191, 6)
  box(0x65564c, 0, -97, -278, 45, 5, 165, 2)
  curved(piece, carbon, [[-335,13,-100,-95,2], [-317,14,-106,-96,4],
    [-268,13,-112,-91,5], [-228,12,-113,-92,4], [-194,17,-103,-93,4]])
  curved(piece, grey, [[-325,6,-103,-96,2], [-278,7,-113,-101,3],
    [-238,7,-115,-103,3], [-213,7,-110,-98,3]])
  disc(0x875329, 0, -92, -346, 17, 17, 20)
  disc(0xb37936, 0, -92, -336, 16, 3, 20)
  disc(black, 0, -92, -333, 9, 3, 20)
  // The two tall brass accents sit in a dark pocket. A third, lower
  // red edge is visible beyond them as the view turns during inspection.
  box(black, 70, -10, -191, 77, 57, 197, 9)
  box(shadow, 70, 15, -191, 77, 8, 194, 4)
  for (const z of [-258, -192, -126]) {
    const stud = (color, r, y, height) =>
      piece(new CylinderGeometry(r,r,height,32), color, 74, y, z)
    stud(0x672329, 29, 7, 32)
    if (z === -258) {
      stud(0x5a1e22, 29, 41, 44)
      stud(0x782a2e, 27, 63, 4)
    } else {
      brass(piece, z)
      stud(0x76401d, 30, 67, 3)
      stud(0xb98137, 32, 70, 4)
      stud(0x9b6b30, 31, 72, 2)
      stud(0x785332, 26, 73, 2)
      stud(0x926a3a, 21, 74, 1)
      stud(0x554838, 9, 75, 1)
    }
  }
}

export function marshalBody(g) {
  const { piece, panel, box, disc } = g
  disc(carbon, 0, 0, -820, 19, 750, 28)
  disc(shadow, 0, 0, -1182, 20, 31, 24)
  disc(ink, 0, 0, -1197, 13, 2, 24)
  farBead(g, -1111)
  disc(grey, 0, 0, -447, 28, 167, 28)
  disc(0xb46234, 0, 0, -408, 29, 8, 32)
  piece(new CylinderGeometry(18,23,29,24), shadow, 0, 38, -479)
  disc(black, 0, 53, -479, 11, 24, 16)
  for (const s of sides) disc(amber, 7 * s, 58, -467, 3, 3)
  shell(piece, carbon, [[-699,23,-44,-20,11], [-658,35,-70,-20,14], [-551,37,-83,-23,15],
    [-361,40,-86,-4,15], [-211,39,-75,-2,14]])
  curved(piece, grey, [[-405,25,-26,27,19], [-345,37,-55,42,22], [-299,41,-66,53,20],
    [-170,41,-73,54,19], [-70,46,-67,62,22], [-21,49,-67,62,19], [19,51,-66,58,20],
    [28,52,-66,39,19], [74,52,-74,27,22], [111,51,-78,17,26], [163,45,-83,-8,30]])
  for (const s of sides) {
    panel(ink, s * 38, 6, [[-651,-28], [-227,-18], [-201,-70], [-579,-82], [-642,-65]], 2)
    panel(grey, s * 41, 4, [[-644,-33], [-232,-22], [-210,-68], [-582,-78], [-640,-61]], 1)
    panel(carbon, s * 42, 3, [[-203,-18], [-74,-18], [-37,-34], [-63,-58], [-186,-70]], 2)
    disc(shadow, s * 43, -35, -188, 9, 4, 16, true)
    curved(piece, grey, [[-74,9,12,54,6], [-19,14,7,65,10], [26,15,7,65,12],
      [40,15,2,58,13], [70,15,-7,43,14], [91,14,-14,30,13], [111,11,-17,18,10],
      [129,7,-25,6,6]], s * 32)
  }
  box(ink, 0, -73, -268, 64, 18, 177, 7)
  box(trim, 0, -83, -268, 49, 6, 155, 2)
  curved(piece, trim, [[-86,18,36,56,9], [-59,24,39,71,11], [12,24,42,67,12], [21,21,42,64,8]])
  curved(piece, ink, [[20,21,24,44,9], [39,23,24,40,7], [81,22,14,33,7], [105,16,4,21,7], [117,9,-3,15,7]])
  piece(new SphereGeometry(11,24,16), trim, 0, 53, 32)
  curved(piece, shadow, [[43,12,40,50,5], [52,14,35,59,6], [66,15,25,57,7],
    [85,15,19,42,6], [103,13,15,34,6], [111,10,12,27,4]])
  for (let i = 0; i < 5; i++) box(grey, 0, 45 - i * 2.6, 82 + i * 5, 26, 3, 3, 0, 0.49)
}
