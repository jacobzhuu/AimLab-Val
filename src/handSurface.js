import * as T from 'three'

const { PI, sin, cos, abs } = Math
// Dye and relief use the same repeat, down to the raised strands of each rib.
// No canvas, hidden image dependency or random noise in the animation loop.
function tile(kind) {
  const n = 256,
    data = new Uint8Array(n * n * 4)
  let state = 74265
  const rand = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = (2 * PI * i) / n,
        y = (2 * PI * j) / n
      const mottling = sin(3 * x + 5 * y + cos(8 * x)) + 0.7 * sin(7 * y - 2 * x) + 0.4 * cos(22 * x + 5 * y)
      let value
      if (kind === 'skin') value = 242 + 2.8 * mottling + 8 * (rand() - 0.5) - (rand() > 0.993 ? 21 : 0)
      else if (kind === 'suede')
        value = 223 + 8 * mottling + 32 * (rand() - 0.5) - 13 * abs(cos(16 * x + 24 * y))
      else {
        const rib = ((i + j) >> 3) & 1 ? cos(32 * x + 16 * y) : cos(16 * x - 32 * y)
        const stitch = cos(10 * (x + y)) + 0.55 * sin(20 * (x - y))
        value =
          207 + 25 * rib + 11 * stitch + 6 * mottling + 24 * (rand() - 0.5) - 14 * abs(sin(8 * y + 4 * x))
      }
      const index = (j * n + i) * 4
      data.fill(Math.min(255, Math.round(value)), index, index + 3)
      data[index + 3] = 255
    }
  const map = new T.DataTexture(data, n, n)
  map.name = 'Hands / ' + kind
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.minFilter = T.LinearMipmapLinearFilter
  map.magFilter = T.LinearFilter
  map.anisotropy = 4
  map.generateMipmaps = map.needsUpdate = true
  return map
}
export function gloveMaterials() {
  const make = (kind, shininess, specular, scale, bumpScale) => {
    const map = tile(kind)
    const mat = new T.MeshPhongMaterial({
      vertexColors: true,
      map,
      shininess,
      specular,
      bumpMap: map,
      bumpScale,
    })
    mat.name = map.name
    mat.userData.handScale = scale
    return mat
  }
  return {
    fabric: make('twill', 19, 0x303846, 135, 0.17),
    leather: make('suede', 32, 0x394556, 105, 0.09),
    flesh: make('skin', 17, 0x2b1d1c, 112, 0.035),
  }
}

// Elliptical sections in the wrist's frame. Trim and inset panels follow the
// same taper as the sleeve, including the radial distortion at a folded elbow.
export function tailoredCuff(parent, buildPart, sweep, materials, size = 1) {
  const { fabric, flesh, leather } = materials
  const cuff = new T.Group()
  cuff.name = 'Twill sleeve'
  cuff.scale.setScalar(size)
  parent.add(cuff)
  const rings = [
    [109, 52],
    [117, 55],
    [126, 56],
    [141, 57],
    [165, 61],
    [197, 64],
    [221, 64],
    [237, 67],
    [250, 68],
    [287, 72],
    [310, 71],
    [322, 75],
    [352, 79],
    [364, 77],
    [392, 82],
    [426, 82],
    [460, 86],
    [524, 91],
    [652, 96],
    [733, 103],
  ]
  function radius(z) {
    const i = Math.max(
      1,
      rings.findIndex((p) => p[0] >= z),
    )
    const [a, r] = rings[i - 1],
      [b, s] = rings[i]
    return T.MathUtils.lerp(r, s, T.MathUtils.clamp((z - a) / (b - a), 0, 1))
  }
  function point(z, a, d = 0) {
    const fold = T.MathUtils.smoothstep(z, 150, 230)
    const r = radius(z) + d + fold * (1.9 * cos(3 * a + 0.021 * z) + 0.85 * sin(7 * a - 0.012 * z))
    return [
      r * cos(a) + z * 0.011,
      0.965 * r * sin(a) - z * 0.026,
      z + fold * (6.2 * sin(2 * a + z * 0.017) + 3.7 * sin(a - z * 0.023)),
    ]
  }
  function wrap(rows, arc = PI * 2, sides = 32) {
    const xyz = [],
      index = []
    for (let i = 0; i < rows.length; i++) {
      const [z, a, width, d] = rows[i]
      for (let j = 0; j <= sides; j++) {
        const angle = a + (j / sides - 0.5) * width * arc
        xyz.push(...point(z, angle, d))
        if (i && j) {
          const q = i * (sides + 1) + j
          index.push(q - sides - 2, q - sides - 1, q, q - sides - 2, q, q - 1)
        }
      }
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
    g.setIndex(index)
    g.computeVertexNormals()
    return g
  }
  buildPart(cuff, flesh, ({ piece }) => {
    piece(
      sweep(
        [
          [-1, 0, -19, 38],
          [-2, -2, 4, 43],
          [0, 0, 37, 46],
          [0, 0, 64, 47],
          [0, 0, 95, 50],
          [0, 0, 132, 52],
        ],
        28,
      ),
      0xdd977b,
    )
  })
  buildPart(cuff, fabric, ({ piece }) => {
    piece(wrap(rings.map(([z]) => [z, 0, 1, 0])), 0x25344d)
    for (let i = 0; i < 4; i++) {
      const a = (i * PI) / 2
      const base = [
        [142, 0, 0.99],
        [170, 0, 0.98],
        [197, 0.04, 0.93],
        [221, 0.12, 0.84],
        [237, 0.17, 0.73],
        [250, 0.21, 0.69],
        [287, 0.31, 0.57],
        [310, 0.36, 0.48],
        [322, 0.39, 0.44],
        [352, 0.43, 0.4],
        [364, 0.45, 0.31],
        [392, 0.52, 0.04],
      ]
      piece(
        wrap(
          base.map(([z, b, w]) => [z, a + b, w, 1.35]),
          1.48,
          11,
        ),
        i % 2 ? 0x172336 : 0x344960,
      )
      piece(
        wrap(
          base.map(([z, b, w]) => [z, a + b - 0.7 * w, 0.072 * w, 2.1]),
          1,
          2,
        ),
        0x647789,
      )
      piece(
        wrap(
          [
            [175, a + 0.52, 0.06, 2],
            [201, a + 0.54, 0.12, 2],
            [239, a + 0.58, 0.07, 2],
            [290, a + 0.65, 0.001, 2],
          ],
          1,
          3,
        ),
        0x52b3be,
      )
      piece(
        wrap(
          [
            [156, a - 0.21, 0.06, 2],
            [172, a, 0.43, 2.1],
            [184, a + 0.1, 0.42, 2.2],
            [224, a + 0.32, 0.012, 2],
          ],
          1,
          6,
        ),
        0x465c74,
      )
      for (let n = 0; n < 8; n++) {
        const z = 164 + n * 9,
          seam = a - 0.6 + (z - 164) * 0.0037
        piece(
          wrap(
            [
              [z, seam, 0.023, 2.6],
              [z + 5, seam + 0.018, 0.023, 2.6],
            ],
            1,
            1,
          ),
          0x718397,
        )
      }
    }
  })
  buildPart(cuff, leather, ({ piece, box }) => {
    function strap(color, profile) {
      piece(
        sweep(
          profile.map(([z, r]) => [0, 0, z, r, r * 0.986]),
          32,
        ),
        color,
      )
    }
    strap(0x111b2a, [
      [-19, 43],
      [-11, 49],
      [3, 51],
      [22, 51],
      [28, 48],
    ])
    strap(0x314754, [
      [-10, 49],
      [-6, 51],
      [8, 53],
      [12, 51],
    ])
    strap(0x5b7786, [
      [15, 51],
      [17, 52],
      [19, 52],
      [20, 51],
    ])
    strap(0x101a2a, [
      [43, 46],
      [46, 53],
      [53, 55],
      [89, 57],
      [98, 56],
      [101, 50],
    ])
    strap(0x405b6b, [
      [48, 54],
      [51, 56],
      [89, 59],
      [95, 56],
    ])
    strap(0x192937, [
      [53, 55],
      [55, 57],
      [87, 60],
      [91, 57],
    ])
    strap(0x60d7dc, [
      [46, 53],
      [47, 55],
      [50, 56],
      [51, 55],
    ])
    strap(0x3cb2bf, [
      [92, 57],
      [94, 58],
      [96, 57],
      [98, 55],
    ])
    strap(0x111c2c, [
      [109, 50],
      [112, 57],
      [124, 59],
      [132, 59],
      [140, 57],
    ])
    strap(0x497584, [
      [119, 59],
      [121, 60],
      [124, 60],
      [125, 59],
    ])
    strap(0x4dc5c3, [
      [127, 59],
      [128, 60],
      [130, 60],
      [131, 59],
    ])
    for (let j = 0; j < 4; j++) {
      const a = (j * PI) / 2
      const plate = (tint, x, r, z, w, h, d, turn = 0, round = 1.3) => {
        const px = x * cos(a) - r * sin(a),
          py = x * sin(a) + r * cos(a)
        box(tint, px, py, z, w, h, d, round, 0, turn, a)
      }
      plate(0x101c29, 0, 56, 72, 40, 6, 33, 0, 3)
      plate(0x385160, 0, 58, 72, 37, 5, 29, 0, 2.3)
      plate(0x1c2e3c, 0, 60.1, 72, 33, 3, 25)
      for (let i = 0; i < 3; i++)
        plate([0x9ef4ed, 0x66baba, 0x506d7b][i], (i - 1) * 8, 62, 72, 4.6, 1.7, 16 - i * 2, -0.34, 0.6)
    }
  })
  return cuff
}
