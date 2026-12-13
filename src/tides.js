import * as T from 'three'

const { PI, sin, cos } = Math
const gold = 0xe8b361,
  edge = 0xbcd7eb,
  steel = 0x466481,
  ink = 0x111b31,
  blue = 0x40dafa
// The hovering blades and the paired ornaments are separate animated models.
export function buildTide(buildPart) {
  const node = new T.Group()
  node.name = 'Tide'
  const lacquer = new T.MeshPhongMaterial({ vertexColors: true, shininess: 74, specular: 0x95cdeb })
  const lit = new T.MeshBasicMaterial({ vertexColors: true })
  buildPart(node, lacquer, ({ piece, panel, box, disc }) => {
    disc(ink, 0, 0, 3, 32, 226, 12)
    for (let i = 0; i < 9; i++) disc(i % 3 === 0 ? 0x635243 : 0x342d39, 0, 0, -85 + 22 * i, 34, 15, 12)
    disc(steel, 0, 0, 107, 37, 27, 10)
    disc(gold, 0, 0, 111, 38, 4, 10)
    disc(ink, 0, 0, -108, 52, 26, 8)
    disc(edge, 0, 0, -118, 55, 7, 8)
    disc(gold, 0, 0, -125, 51, 6, 8)
    piece(new T.TorusGeometry(24, 7, 8, 18), steel, 0, 0, 141, 0, PI / 2)
    // A split crescent profile encloses a channel of light.
    panel(
      ink,
      0,
      27,
      [
        [-117, 40],
        [-229, 66],
        [-331, 53],
        [-457, 15],
        [-550, -52],
        [-378, -20],
        [-242, -25],
        [-148, -64],
        [-115, -39],
      ],
      4,
    )
    for (const s of [-1, 1]) {
      panel(
        edge,
        s * 14,
        5,
        [
          [-123, 42],
          [-227, 68],
          [-352, 51],
          [-460, 18],
          [-550, -52],
          [-444, 1],
          [-320, 32],
          [-233, 43],
          [-169, 30],
        ],
        2,
      )
      panel(
        steel,
        s * 16,
        4,
        [
          [-146, -53],
          [-247, -14],
          [-392, -11],
          [-531, -44],
          [-403, 2],
          [-302, 18],
          [-230, 23],
          [-159, -3],
        ],
        2,
      )
      panel(
        0xeef5ff,
        s * 19,
        3,
        [
          [-148, -62],
          [-232, -28],
          [-356, -24],
          [-478, -35],
          [-374, -15],
          [-233, -11],
          [-156, -37],
        ],
        1,
      )
      panel(
        ink,
        s * 19,
        6,
        [
          [-118, 37],
          [-237, 44],
          [-348, 23],
          [-237, 13],
          [-135, -41],
        ],
        3,
      )
      panel(
        0x40688f,
        s * 22,
        4,
        [
          [-142, 21],
          [-209, 31],
          [-241, 21],
          [-159, -6],
        ],
        1,
      )
      for (let i = 0; i < 3; i++) box(gold, 25 * s, 24 - i * 7, -148 - i * 12, 5, 16, 5, 1, 0.52)
      disc(gold, s * 26, 9, -207, 15, 5, 6, true)
      disc(ink, s * 29, 9, -207, 12, 5, 6, true)
    }
  })
  buildPart(node, lit, ({ panel, disc, piece }) => {
    for (const s of [-1, 1]) {
      panel(blue, s * 25, 3, [
        [-146, -37],
        [-230, -1],
        [-327, 7],
        [-457, -17],
        [-353, 16],
        [-249, 13],
        [-179, -12],
      ])
      panel(0xd7fcff, s * 26, 2, [
        [-217, -7],
        [-270, 7],
        [-350, 9],
        [-263, 12],
        [-228, 4],
      ])
      disc(0x50eeff, s * 32, 9, -207, 8, 3, 4, true)
      piece(new T.TorusGeometry(36, 2.5, 6, 16), blue, 0, 0, 96)
    }
  })
  // The links hang below the palms. Give the two directions different
  // stiffness so that the arc settles as the hands come to rest.
  const links = []
  const ringMesh = new T.TorusGeometry(12, 3.4, 7, 16).scale(0.87, 1.52, 1)
  const chainMetal = new T.MeshPhongMaterial({ color: steel, specular: 0x94d4fc, shininess: 32 })
  const endMetal = new T.MeshPhongMaterial({ color: gold, specular: 0x94d4fc, shininess: 32 })
  for (let i = 0; i < 9; i++) {
    const link = new T.Mesh(ringMesh, i === 8 ? endMetal : chainMetal)
    node.add(link)
    links.push(link)
  }
  function hang(t, swing, turn) {
    let x = 0,
      y = 0,
      z = 159
    links.forEach((ring, i) => {
      const w = i / 8
      x += 4 * sin(t * 2.4 - 2 * w) + 14 * turn
      y -= 10 + 15 * w
      z += 21 - 10 * w + 3 * cos(t * 3 - w) + 9 * swing
      ring.position.set(x, y, z)
      ring.rotation.set(-1 + 0.59 * w, (i % 2) * 1.45 + t * 0.06, turn * 0.4)
    })
  }
  hang(0, 0, 0)
  return { node, hang }
}
export function buildStorm(buildPart) {
  const cloud = new T.Group()
  cloud.name = 'Blade Storm'
  const blade = new T.Group()
  const gloss = new T.MeshPhongMaterial({ vertexColors: true, shininess: 62, specular: 0xc5ffff })
  const lit = new T.MeshBasicMaterial({ vertexColors: true })
  buildPart(blade, gloss, ({ piece, panel, disc }) => {
    piece(new T.TorusGeometry(23, 6, 6, 20), steel, 0, 0, 103, 0, PI / 2)
    disc(ink, 0, 0, 46, 14, 75, 8)
    for (let j = 0; j < 4; j++) disc(edge, 0, 0, 21 + j * 15, 16, 4, 8)
    panel(
      0xe2fcff,
      0,
      13,
      [
        [-238, 0],
        [-31, 33],
        [14, 17],
        [14, -17],
        [-31, -33],
      ],
      2,
    )
    for (const s of [-1, 1]) {
      panel(
        0x407692,
        s * 8,
        4,
        [
          [-205, 0],
          [-33, 6],
          [9, 18],
          [-24, -16],
        ],
        1,
      )
      disc(ink, 12 * s, 0, -17, 18, 6, 8, true)
    }
  })
  buildPart(blade, lit, ({ piece, panel, disc }) => {
    for (const s of [-1, 1]) {
      panel(0x65fff8, 14 * s, 2, [
        [-226, 0],
        [-48, 4],
        [-15, -6],
        [-105, -5],
      ])
      disc(0x51fff9, 17 * s, 0, -17, 10, 4, 6, true)
    }
    piece(new T.TorusGeometry(16, 2.4, 6, 16), 0x93ffff, 0, 0, 103, 0, PI / 2)
  })
  const pieces = Array.from({ length: 5 }, () => {
    const copy = blade.clone()
    cloud.add(copy)
    return copy
  })
  return {
    node: cloud,
    update(t, m) {
      cloud.visible = m.storm > 0.02 && m.blades > 0
      if (!cloud.visible) return
      pieces.forEach((obj, i) => {
        const s = i % 2 ? -1 : 1,
          rank = i >> 1,
          angle = 0.75 + rank * 0.22
        obj.visible = i < m.blades
        const strike = m.volleyAll || i === m.blades - 1 ? m.volley : 0
        obj.position.set(
          s * (444 + rank * 72 + sin(t * 2 + i) * 13 - 240 * strike),
          -152 + rank * 120 + cos(t * 3 + i) * 10 - 305 * (1 - m.storm),
          -782 + rank * 19 - 572 * strike,
        )
        obj.rotation.set(
          0.1 - 0.18 * rank,
          s * angle + 0.15 * cos(t + i),
          -0.22 * s + 0.19 * sin(2 * t + i),
          'YXZ',
        )
        obj.scale.setScalar(0.72 + 0.09 * rank)
      })
    },
  }
}
