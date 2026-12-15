import { CylinderGeometry, Float32BufferAttribute, SphereGeometry, Vector3 } from 'three'
import { shell } from './shell.js'

const ink = 0x10131a, black = 0x1c2028, shadow = 0x242931, carbon = 0x303642
const grey = 0x404754, trim = 0x59606b, amber = 0xdf9849
const sides = [-1, 1]

// Both pieces are authored in body space. The animation drives just one
// transform, keeping the seam, grooves and edge highlights together.
export function movingTrim(id, { piece, panel, box, disc }) {
  if (id === 'bucky') {
    shell(piece, shadow, [[-799,28,-71,-20,15], [-780,42,-89,-11,18],
      [-718,43,-88,-10,18], [-650,39,-82,-14,18], [-458,40,-83,-12,19],
      [-414,46,-87,-8,20], [-391,42,-74,-16,16]])
    for (const s of sides) {
      panel(ink, s * 39, 5, [[-698,-32], [-683,-55], [-665,-60], [-446,-60],
        [-430,-34], [-451,-26], [-689,-26]], 2)
      for (let i = 0; i < 11; i++)
        box(carbon, s * 43, -42, -669 + 20 * i, 4, 27, 12, 1.5, -0.22)
      disc(trim, s * 43, -40, -746, 5, 4, 12, true)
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

// Blend the longitudinal reflections between stations, keeping the flat
// end caps hard. Run once at mesh construction, never during playback.
function curved(piece, color, stations, offset) {
  shell((geo, tint, x) => {
    const { position, normal } = geo.attributes
    const sums = new Map()
    const refs = []
    for (let i = 0; i < normal.count; i++) {
      if (Math.abs(normal.getZ(i)) === 1) continue
      const key = position.getX(i) + '/' + position.getY(i) + '/' + position.getZ(i)
      if (!sums.has(key)) sums.set(key, new Vector3())
      refs[i] = sums.get(key)
      refs[i].x += normal.getX(i)
      refs[i].y += normal.getY(i)
      refs[i].z += normal.getZ(i)
    }
    for (const n of sums.values()) n.normalize()
    refs.forEach((n, i) => normal.setXYZ(i, n.x, n.y, n.z))
    piece(geo, tint, x)
  }, color, stations, offset)
}

// A low-frequency variation in the brass follows the curvature even as
// the directional highlight from the shared coating passes over it.
function brass(piece, z) {
  const shape = new CylinderGeometry(30, 30, 57, 40)
  const { normal } = shape.attributes
  const dye = []
  for (let i = 0; i < normal.count; i++) {
    const x = normal.getX(i)
    const shine = Math.exp(-((x + 0.69) ** 2) * 49)
    const band = 0.72 + x * 0.21 + shine * 0.93
    dye.push(0.62 * band, 0.194 * band, 0.043 * band)
  }
  shape.setAttribute('color', new Float32BufferAttribute(dye, 3))
  piece(shape, amber, 78, 47.5, z)
}

export function buckyBody(g) {
  const { piece, box, panel, disc } = g
  disc(carbon, 0, 0, -675, 23, 713, 28)
  disc(shadow, 0, -46, -664, 20, 671, 24)
  disc(black, 0, 0, -1017, 26, 36, 24)
  disc(ink, 0, 0, -1035, 18, 2, 24)
  disc(grey, 0, 0, -1004, 27, 5, 24)
  shell(piece, shadow, [[-986,25,-64,21,19], [-981,28,-72,28,22], [-956,28,-72,28,22], [-951,25,-64,21,19]])
  farBead(g, -960, 31)
  shell(piece, carbon, [[-751,19,4,21,8], [-721,21,4,29,8], [-590,24,2,34,9],
    [-490,33,-17,51,12], [-308,40,-51,59,16]])
  curved(piece, grey, [[-449,31,-63,29,14], [-419,43,-84,43,12], [-351,46,-90,54,14],
    [-280,47,-87,58,14], [-215,48,-87,61,19], [-170,49,-87,56,24],
    [-126,52,-92,41,30], [-95,54,-95,23,33], [-69,54,-97,3,36], [-61,53,-97,-2,35]])
  // The rear steps down in one long rounded arc. The centre tongue overlaps
  // the darker section while the raised side edges die away on either side.
  curved(piece, shadow, [[-86,49,-92,10,31], [-62,52,-96,-3,35], [-38,51,-99,-20,35],
    [25,51,-106,-33,35], [80,48,-108,-36,33], [128,44,-95,-28,30], [161,42,-87,-10,30]])
  curved(piece, grey, [[-82,25,-31,10,9], [-67,26,-39,3,7], [-40,26,-43,-15,8],
    [-35,24,-42,-17,6]])
  shell(piece, ink, [[-202,14,48,59,4], [-185,16,44,59,6], [-151,16,37,52,7],
    [-105,16,15,31,6], [-97,13,14,27,4]])
  curved(piece, shadow, [[-190,11,50,59,4], [-179,13,50,68,6], [-160,14,44,67,7],
    [-142,14,40,56,7], [-123,14,32,46,5], [-116,12,30,44,6], [-112,8,31,42,4]])
  piece(new CylinderGeometry(4,4,4,16), ink, 0, 31, -104, 0.5)
  piece(new CylinderGeometry(2.5,2.5,3,16), grey, 0, 32, -104, 0.5)
  box(ink, 0, -16, -37, 30, 4, 8, 2, 0.43)
  box(0xbb7039, 0, -14, -36, 23, 2, 4, 1, 0.43)
  for (const s of sides) {
    panel(carbon, s * 45, 6, [[-416,17], [-268,12], [-181,-4], [-121,-28],
      [-116,-65], [-204,-75], [-350,-82], [-407,-65]], 2)
    panel(shadow, s * 47, 4, [[-396,-46], [-283,-54], [-183,-68], [-256,-79], [-371,-86]], 2)
    panel(ink, s * 55, 9, [[-114,-41], [-94,-46], [-109,-117], [-129,-111]], 4)
    panel(grey, s * 62, 3, [[-112,-45], [-99,-48], [-110,-100], [-122,-97]], 1)
    disc(black, s * 51, -65, -335, 9, 5, 16, true)
    disc(grey, s * 54, -65, -335, 6, 2, 16, true)
  }
  box(ink, 0, -87, -278, 67, 18, 191, 6)
  box(0x88735f, 0, -97, -278, 46, 5, 166, 2)
  // The two tall brass accents sit in a dark pocket. A third, lower
  // red edge is visible beyond them as the view turns during inspection.
  box(black, 70, -10, -191, 77, 57, 197, 9)
  for (const z of [-258, -192, -126]) {
    const stud = (color, r, y, height) =>
      piece(new CylinderGeometry(r,r,height,32), color, 78, y, z)
    stud(0x852d2e, 29, 7, 32)
    if (z === -258) {
      stud(0x662427, 29, 46, 50)
      stud(0x8c3334, 27, 72, 4)
    } else {
      brass(piece, z)
      stud(0x96542a, 31, 74, 4)
      stud(0xcf923e, 33, 78, 5)
      stud(0xbd8949, 29, 81, 2)
      stud(0xa87d46, 22, 82.5, 2)
      stud(0x776858, 9, 84, 2)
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
