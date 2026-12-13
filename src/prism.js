import * as T from 'three'

// Cut-glass insets for the twilight colorway. Optical facets use their own
// color gradients so the planes remain legible under the small fill light.
export function addPrisms(parent, buildPart, paint) {
  const positions = [],
    colors = [],
    seams = []
  const palette = [0x2e2b6b, 0x4e4ca1, 0x605ad9, 0x9693ee, 0xb29dff, 0xe5d0fc, 0xf9f2ff].map(
    (v) => new T.Color(v),
  )
  function tri(a, b, c, i, j, k) {
    positions.push(...a, ...b, ...c)
    for (const t of [i, j, k]) colors.push(...palette[t].toArray())
  }
  function cut(points, apex, bias) {
    for (let i = 0; i < points.length; i++) {
      const p = points[i],
        q = points[(i + 1) % points.length]
      const tone = 1 + ((bias + (i % 3)) % 4)
      tri(p, q, apex, tone - 1, Math.min(tone + 1 + (i % 2), 6), i % 2 === 0 ? 6 : 3)
      if ((i + bias) % 3 === 0) seams.push(...p, ...apex)
    }
  }

  buildPart(parent, paint, ({ panel, box }) => {
    for (const s of [-1, 1]) {
      panel(
        0x211c40,
        s * 57,
        18,
        [
          [-649, 10],
          [-619, 72],
          [-506, 72],
          [-317, 84],
          [-271, 49],
          [-316, -26],
          [-548, -47],
        ],
        5,
      )
      panel(
        0x5f4b99,
        s * 70,
        8,
        [
          [-626, 60],
          [-467, 69],
          [-317, 79],
          [-334, 70],
          [-502, 63],
          [-609, 49],
        ],
        2,
      )
      panel(
        0x362957,
        s * 66,
        13,
        [
          [-572, -43],
          [-315, -29],
          [-239, 32],
          [-307, -62],
          [-430, -77],
        ],
        4,
      )
      panel(
        0x52467b,
        s * 72,
        7,
        [
          [-321, -64],
          [-88, -51],
          [128, -64],
          [173, -89],
          [3, -102],
          [-237, -96],
        ],
        3,
      )
      panel(
        0x31274d,
        s * 65,
        20,
        [
          [63, 83],
          [170, 99],
          [274, 79],
          [331, 12],
          [177, 8],
          [91, 19],
        ],
        4,
      )
      panel(
        0x6c4e85,
        s * 72,
        10,
        [
          [66, 29],
          [152, 28],
          [304, -1],
          [131, 8],
          [80, 20],
        ],
        3,
      )
      panel(
        0x2d2646,
        s * 55,
        25,
        [
          [165, 65],
          [198, 106],
          [335, 56],
          [375, 5],
          [309, -67],
          [277, 3],
        ],
        5,
      )
      box(0x685485, s * 38, 93, 237, 18, 26, 150, 4, 0.28, 0, 0.19 * s)
      box(0x829bcf, s * 60, 106, 101, 12, 67, 33, 3, -0.42, 0, -0.15 * s)
      panel(
        0x99b3e1,
        s * 53,
        14,
        [
          [-363, 79],
          [-340, 101],
          [-316, 99],
          [-330, 77],
          [-318, 53],
          [-342, 50],
        ],
        3,
      )
    }
  })
  for (const side of [-1, 1]) {
    const slab = (ring, center, variant) =>
      cut(
        ring.map(([x, y, z]) => [side * x, y, z]),
        [side * center[0], center[1], center[2]],
        variant,
      )
    slab(
      [
        [69, 6, -626],
        [68, 52, -594],
        [74, 57, -492],
        [73, 65, -330],
        [76, 21, -310],
        [76, -27, -371],
        [75, -34, -538],
      ],
      [91, 4, -473],
      2,
    )
    slab(
      [
        [34, 24, -928],
        [47, 43, -821],
        [66, 59, -626],
        [67, 0, -614],
        [65, -37, -626],
        [48, -23, -856],
      ],
      [69, 12, -752],
      3,
    )
    slab(
      [
        [78, 33, 94],
        [79, 78, 145],
        [80, 89, 178],
        [79, 76, 242],
        [78, 27, 296],
        [78, 24, 230],
      ],
      [98, 55, 203],
      1,
    )
    slab(
      [
        [43, 93, 168],
        [26, 99, 216],
        [27, 66, 317],
        [44, 41, 336],
        [57, 55, 292],
        [53, 83, 227],
      ],
      [51, 99, 242],
      2,
    )
    slab(
      [
        [73, 48, -316],
        [69, 78, -363],
        [68, 46, -512],
        [72, 42, -430],
      ],
      [80, 61, -413],
      0,
    )
  }
  cut(
    [
      [-25, 84, 164],
      [3, 101, 172],
      [24, 91, 195],
      [22, 86, 259],
      [8, 50, 338],
      [-16, 69, 298],
      [-19, 92, 253],
    ],
    [6, 111, 241],
    1,
  )
  const facets = new T.BufferGeometry()
  facets.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  facets.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  const surface = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
  const crystal = new T.Mesh(facets, surface)
  const lines = new T.BufferGeometry()
  lines.setAttribute('position', new T.Float32BufferAttribute(seams, 3))
  const gleam = new T.LineBasicMaterial({
    color: 0xf3ddff,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
  })
  parent.add(crystal, new T.LineSegments(lines, gleam))
  return (time, flash) => {
    surface.color.setScalar(0.93 + 0.12 * Math.sin(1.8 * time) + flash * 0.66)
    gleam.opacity = 0.46 + 0.28 * Math.cos(2.1 * time)
  }
}
