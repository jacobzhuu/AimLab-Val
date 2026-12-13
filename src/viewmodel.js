import * as THREE from 'three'
import { skyHands, castDrop } from './skyKit.js'
import { createGrove } from './grove.js'
import { addPrisms } from './prism.js'
import { applyEquip, applyDisplay } from './equipMotion.js'
import { createFieldKit } from './fieldKit.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Vesper 7 pulse emitter. The prop is modeled in local millimetres, facing -Z.
const ink = 0x090b12,
  shadow = 0x141723,
  navy = 0x273049,
  slate = 0x38445c,
  graphite = 0x4c5a77,
  steel = 0x687da1,
  edge = 0x99aac0,
  silver = 0xc3d1d6
const brass = 0xb27841,
  amber = 0xaeb9ff,
  light = 0xffdf88
const { PI, sin, cos } = Math
const { clamp, smoothstep } = THREE.MathUtils

// Join the static panels and fittings in each animated assembly into one draw.
function buildPart(parent, material, build) {
  const parts = []
  function piece(geo, color, x = 0, y = 0, z = 0, ax = 0, ay = 0, az = 0) {
    if (geo.index) geo = geo.toNonIndexed()
    geo.deleteAttribute('uv')
    geo.rotateX(ax).rotateY(ay).rotateZ(az).translate(x, y, z)
    const tint = new THREE.Color(color),
      colors = [],
      uv = []
    const pos = geo.attributes.position,
      norm = geo.attributes.normal
    for (let i = 0; i < pos.count; i++) {
      // A soft occlusion gradient under the side panels and inside the grip.
      const ao = material.userData.handScale
        ? 0.93 + 0.09 * norm.getY(i) + 0.045 * norm.getX(i)
        : material.isMeshPhongMaterial
          ? clamp(0.84 + pos.getY(i) * 0.0027 + Math.abs(pos.getX(i)) * 0.0007, 0.53, 1.09)
          : 1
      const rim =
        material.userData.hard && norm.getY(i) > 0.21 && norm.getY(i) < 0.93
          ? (0.02 + (0.5 + 0.5 * sin(pos.getZ(i) * 0.07)) * 0.064) * Math.abs(norm.getX(i))
          : 0
      const dye = material.userData.handScale && geo.attributes.color
      if (dye) colors.push(dye.getX(i) * ao, dye.getY(i) * ao, dye.getZ(i) * ao)
      else colors.push(tint.r * ao + rim, tint.g * ao + rim * 1.1, tint.b * ao + rim * 1.45)
      if (material.map) {
        const u = pos.getZ(i) + pos.getX(i) * 0.28
        const v = pos.getY(i) + pos.getX(i) * 0.72
        const scale = material.userData.handScale
        if (scale)
          uv.push(
            (pos.getZ(i) + pos.getX(i) * 0.65 + pos.getY(i) * 0.31) / scale,
            (pos.getY(i) - pos.getX(i) * 0.8 + pos.getZ(i) * 0.27) / scale,
          )
        else uv.push(u / 296, v / 296)
      }
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    if (uv.length) geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    parts.push(geo)
  }
  const box = (c, x, y, z, w, h, d, r = 0, ...rot) =>
    piece(r ? new RoundedBoxGeometry(w, h, d, 1, r) : new THREE.BoxGeometry(w, h, d), c, x, y, z, ...rot)
  const disc = (c, x, y, z, r, len, sides = 12, lateral = false) =>
    piece(
      new THREE.CylinderGeometry(r, r, len, sides),
      c,
      x,
      y,
      z,
      lateral ? 0 : PI / 2,
      0,
      lateral ? PI / 2 : 0,
    )
  // A chamfered panel, described by its side silhouette as [z, y] pairs.
  function panel(c, x, thickness, points, bevel = 0) {
    const shape = new THREE.Shape(points.map(([z, y]) => new THREE.Vector2(z, y)))
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: thickness,
      bevelEnabled: bevel > 0,
      bevelSegments: 1,
      bevelSize: bevel,
      bevelThickness: bevel,
    })
    piece(geo.translate(0, 0, -thickness / 2), c, x, 0, 0, 0, -PI / 2)
  }
  function stud(x, y, z, r = 5) {
    disc(ink, x, y, z, r, 2, 10, true)
    disc(steel, x - 1, y, z, r * 0.67, 1.6, 8, true)
    disc(shadow, x - 2, y, z, r * 0.38, 1, 6, true)
  }
  build({ piece, box, disc, panel, stud })
  const mesh = new THREE.Mesh(mergeGeometries(parts), material)
  parent.add(mesh)
  return mesh
}

// Fine grain and sparse brush strokes are baked once and shared by the casing.
function brushedFinish() {
  const tile = document.createElement('canvas')
  tile.width = tile.height = 512
  const ctx = tile.getContext('2d')
  let seed = 724
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  ctx.fillStyle = '#a8a8a8'
  ctx.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 3000; i++) {
    const x = random() * 512,
      y = random() * 512
    const length = random() ** 4 * 81 + 2
    const pale = random() < 0.49
    ctx.fillStyle = pale ? 'rgba(255,255,255,.15)' : 'rgba(40,40,40,.11)'
    ctx.fillRect(x, y, length, 0.55 + random() * 1.7)
  }
  const map = new THREE.CanvasTexture(tile)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.anisotropy = 4
  return map
}

// A worn, silk-screened serial mark on the left flank.
function markings(body, x = -73.6) {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 256
  const c = canvas.getContext('2d')
  c.fillStyle = '#c1c5c7'
  c.font = 'bold italic 118px Arial,sans-serif'
  c.fillText('VESPER', 47, 143, 500)
  c.fillStyle = '#df9958'
  c.fillText('7', 564, 143)
  c.fillStyle = '#84919e'
  c.font = 'bold 38px monospace'
  c.fillText('P U L S E    /    N ° 1 4', 45, 201)
  for (let i = 0; i < 28; i++) c.fillRect(707 + i * 9, 67, 2 + (i % 5), 118 - (i % 2) * 15)
  for (let i = 0; i < 130; i++) {
    c.clearRect(1040 * (0.5 + 0.5 * cos(97 * i)), 130 + 90 * sin(87 * i), 3 + (i % 11), 2)
  }
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(154, 38.5),
    new THREE.MeshBasicMaterial({
      map,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  )
  plate.position.set(x, 13, -95)
  plate.rotation.y = -PI / 2
  body.add(plate)
  body.userData.wordmark = map
}

function makeShell(body, paint, glow) {
  buildPart(body, paint, ({ box, disc, panel, stud }) => {
    // Opposed, chamfered vanes surround the exposed amber ribbon.
    panel(
      ink,
      0,
      52,
      [
        [-951, 12],
        [-872, 27],
        [-658, 28],
        [-621, -28],
        [-882, -27],
        [-950, -15],
      ],
      4,
    )
    for (const s of [-1, 1]) {
      panel(
        navy,
        0,
        55,
        [
          [-953, s * 19],
          [-938, s * 31],
          [-831, s * 36],
          [-791, s * 17],
        ],
        5,
      )
      panel(
        slate,
        0,
        62,
        [
          [-764, s * 18],
          [-710, s * 40],
          [-648, s * 40],
          [-621, s * 21],
        ],
        5,
      )
      panel(
        steel,
        32 * s,
        3,
        [
          [-938, 23],
          [-845, 28],
          [-871, 21],
          [-933, 19],
        ],
        1,
      )
      panel(
        steel,
        32 * s,
        3,
        [
          [-937, -23],
          [-845, -28],
          [-871, -21],
          [-933, -19],
        ],
        1,
      )
      for (let i = 0; i < 3; i++) box(ink, 33 * s, 0, -931 + i * 18, 5, 34, 7, 1, -0.32)
      panel(
        graphite,
        31 * s,
        5,
        [
          [-846, 11],
          [-681, 11],
          [-672, -9],
          [-827, -9],
        ],
        2,
      )
      panel(
        ink,
        35 * s,
        2,
        [
          [-834, 7],
          [-702, 7],
          [-689, -5],
          [-820, -5],
        ],
        1,
      )
    }
    box(shadow, 0, 0, -652, 78, 80, 27, 9)
    box(steel, 0, 0, -641, 80, 83, 6, 3)
    panel(
      shadow,
      0,
      77,
      [
        [-639, 30],
        [-572, 55],
        [-249, 56],
        [-204, 32],
        [-213, -74],
        [-552, -77],
        [-631, -49],
      ],
      7,
    )
    panel(
      navy,
      0,
      84,
      [
        [-631, 19],
        [-485, 20],
        [-384, 40],
        [-306, 40],
        [-279, -55],
        [-551, -58],
        [-627, -41],
      ],
      5,
    )
    panel(
      slate,
      0,
      74,
      [
        [-649, 32],
        [-601, 61],
        [-368, 61],
        [-294, 40],
        [-625, 21],
      ],
      5,
    )
    panel(
      graphite,
      0,
      57,
      [
        [-604, 63],
        [-562, 69],
        [-382, 69],
        [-351, 63],
      ],
      2,
    )
    panel(
      shadow,
      0,
      58,
      [
        [-587, 66],
        [-561, 76],
        [-529, 76],
        [-518, 58],
      ],
      3,
    )
    for (let i = 0; i < 5; i++) box(ink, 0, 70, -499 + 24 * i, 42, 4, 12, 1)
    panel(steel, 0, 39, [
      [-943, 31],
      [-927, 36],
      [-864, 38],
      [-889, 35],
    ])
    panel(
      graphite,
      0,
      44,
      [
        [-842, 31],
        [-723, 32],
        [-763, 40],
        [-839, 37],
      ],
      2,
    )
    for (const s of [-1, 1]) {
      panel(
        ink,
        s * 45,
        5,
        [
          [-595, 43],
          [-355, 45],
          [-323, 34],
          [-569, 27],
        ],
        2,
      )
      for (let i = 0; i < 5; i++) box(steel, s * 50, 39, -548 + i * 31, 4, 12, 5, 0, -0.6)
      panel(steel, s * 47, 2, [
        [-609, 8],
        [-515, 14],
        [-552, 7],
        [-606, 5],
      ])
      for (let j = 0; j < 6; j++) box(shadow, 47 * s, -34, -579 + 39 * j, 5, 34, 15, 2, 0.25)
    }
    // The polyhedral spine tapers back toward the camera. Layered overhangs cast
    // narrow painted shadows onto the segmented lower cowl.
    panel(
      ink,
      0,
      100,
      [
        [-349, 47],
        [-257, 74],
        [183, 74],
        [393, 8],
        [389, -67],
        [192, -98],
        [-288, -95],
      ],
      9,
    )
    panel(
      navy,
      0,
      112,
      [
        [-355, 42],
        [-260, 70],
        [142, 68],
        [288, -22],
        [184, -92],
        [-279, -91],
        [-334, -67],
      ],
      6,
    )
    panel(
      slate,
      0,
      122,
      [
        [-298, 42],
        [-243, 66],
        [91, 66],
        [21, 8],
        [-299, 8],
      ],
      6,
    )
    panel(
      graphite,
      0,
      100,
      [
        [-277, 67],
        [-227, 78],
        [117, 78],
        [151, 59],
        [-241, 61],
      ],
      4,
    )
    panel(
      ink,
      0,
      71,
      [
        [-260, 77],
        [150, 77],
        [153, 88],
        [-236, 88],
      ],
      3,
    )
    panel(
      navy,
      0,
      61,
      [
        [-261, 80],
        [-200, 93],
        [-123, 93],
        [-77, 82],
      ],
      4,
    )
    for (let i = 0; i < 4; i++) box(steel, 0, 97, -197 + 21 * i, 48, 3, 5, 1)
    for (const s of [-1, 1]) {
      panel(
        shadow,
        s * 61,
        8,
        [
          [-333, 38],
          [-310, 48],
          [-243, 37],
          [-283, -70],
          [-321, -55],
        ],
        3,
      )
      panel(
        graphite,
        s * 65,
        7,
        [
          [-328, 38],
          [-306, 46],
          [-271, 38],
          [-300, -43],
          [-322, -37],
        ],
        3,
      )
      panel(
        steel,
        s * 70,
        4,
        [
          [-325, 29],
          [-313, 38],
          [-295, 33],
          [-305, 24],
        ],
        1,
      )
      panel(
        ink,
        s * 63,
        8,
        [
          [-265, 44],
          [34, 44],
          [79, -39],
          [-201, -69],
          [-258, -51],
        ],
        4,
      )
      panel(
        slate,
        s * 65,
        10,
        [
          [-245, 40],
          [-6, 40],
          [27, -10],
          [-54, -36],
          [-213, -36],
          [-251, -8],
        ],
        3,
      )
      panel(
        graphite,
        s * 70,
        5,
        [
          [-233, 42],
          [-20, 42],
          [-49, 35],
          [-214, 35],
        ],
        1,
      )
      panel(edge, s * 74, 1, [
        [-209, 41],
        [-65, 41],
        [-90, 39],
        [-206, 39],
      ])
      panel(ink, s * 73, 2, [
        [-180, -19],
        [-61, -19],
        [-93, -26],
        [-168, -26],
      ])
      panel(brass, s * 74, 2, [
        [-181, -19],
        [-129, -19],
        [-151, -22],
        [-177, -22],
      ])
      panel(
        shadow,
        s * 60,
        7,
        [
          [-271, -55],
          [-172, -66],
          [20, -62],
          [-49, -96],
          [-246, -89],
        ],
        3,
      )
      for (let i = 0; i < 5; i++) box(graphite, s * 66, -77, -226 + i * 30, 4, 18, 13, 1, -0.42)
      panel(
        slate,
        s * 59,
        13,
        [
          [7, 64],
          [135, 64],
          [232, -26],
          [166, -73],
          [70, -73],
          [-12, 4],
        ],
        6,
      )
      panel(
        graphite,
        s * 65,
        10,
        [
          [108, 62],
          [179, 40],
          [231, 3],
          [215, -26],
        ],
        3,
      )
      panel(
        ink,
        s * 66,
        10,
        [
          [127, 40],
          [199, -34],
          [166, -47],
          [101, 9],
        ],
        3,
      )
      for (let i = 0; i < 3; i++) box(steel, s * 76, 13 - i * 14, 133 + i * 14, 5, 18, 5, 1, -0.31)
      panel(brass, s * 71, 2, [
        [61, -58],
        [148, -59],
        [134, -62],
        [68, -62],
      ])
      panel(
        shadow,
        s * 57,
        6,
        [
          [167, 50],
          [225, 42],
          [362, -5],
          [336, -39],
          [217, -11],
        ],
        4,
      )
    }
    // Nicks on the most exposed ridges.
    for (let i = 0; i < 4; i++) {
      box(i % 2 ? steel : silver, -72, 51 + i, 75 + 7 * i, 2, 1.6, 4 + i, 0, -0.35)
      box(i % 2 ? steel : graphite, -73.7, 28 - i * 1.6, -201 + 7 * i, 1.3, 1.8, 8 + i * 2, 0, 0.27)
      box(i % 2 ? edge : graphite, -49, 58, -528 + 4 * i, 1, 1, 2, 0, 0.13)
    }
    stud(-66, -45, 228, 5)
    stud(-66, -46, 281, 5)
    stud(-74, 13, -212, 8)
    stud(-74, -8, -29, 5)
    stud(-72, 14, -312, 5)
    stud(-72, 44, 104, 6)
    stud(-72, -46, 110, 5)
    // Recessed bearing and the Vesper compass seal.
    disc(shadow, -72, 1, 47, 44, 9, 12, true)
    disc(steel, -77, 1, 47, 39, 4, 12, true)
    disc(ink, -80, 1, 47, 36, 5, 12, true)
    disc(navy, -83, 1, 47, 31, 4, 12, true)
    for (let i = 0; i < 8; i++) {
      const a = (i * PI) / 4
      box(i % 2 ? steel : brass, -86, 1 + 31 * cos(a), 47 + 31 * sin(a), 2, 6, 3, 0, a)
    }
    panel(edge, -86, 2, [
      [47, 25],
      [52, 5],
      [67, 1],
      [52, -3],
      [47, -9],
      [42, -3],
      [27, 1],
      [42, 5],
    ])
    panel(brass, -87, 2, [
      [47, -25],
      [52, -6],
      [47, 1],
      [42, -6],
    ])
    disc(shadow, -89, 1, 47, 5, 3, 6, true)

    // Offset upper fins framing the slim segmented charge meter.
    panel(
      navy,
      0,
      73,
      [
        [-87, 76],
        [-46, 97],
        [63, 101],
        [97, 77],
      ],
      4,
    )
    panel(
      ink,
      0,
      58,
      [
        [-61, 92],
        [-31, 103],
        [63, 103],
        [96, 82],
        [80, 79],
      ],
      3,
    )
    for (const s of [-1, 1]) {
      panel(
        shadow,
        s * 39,
        17,
        [
          [-102, 73],
          [-80, 107],
          [-24, 123],
          [36, 123],
          [85, 85],
        ],
        4,
      )
      panel(
        slate,
        s * 43,
        15,
        [
          [-88, 79],
          [-70, 107],
          [-21, 119],
          [32, 119],
          [49, 104],
          [-23, 79],
        ],
        4,
      )
      panel(
        steel,
        s * 48,
        6,
        [
          [-71, 108],
          [-20, 122],
          [29, 122],
          [5, 116],
          [-24, 116],
        ],
        2,
      )
      panel(
        ink,
        s * 56,
        3,
        [
          [-60, 102],
          [-16, 113],
          [4, 111],
          [-24, 103],
          [-47, 98],
        ],
        1,
      )
      panel(brass, s * 59, 2, [
        [-44, 101],
        [-20, 108],
        [-9, 108],
        [-35, 101],
      ])
      box(steel, s * 36, 110, 52, 7, 22, 6, 1, 0.65)
      panel(
        shadow,
        s * 38,
        29,
        [
          [20, 118],
          [40, 135],
          [53, 135],
          [61, 110],
          [48, 101],
        ],
        3,
      )
      panel(
        graphite,
        s * 38,
        22,
        [
          [37, 128],
          [43, 136],
          [51, 136],
          [60, 111],
          [51, 111],
        ],
        2,
      )
      box(steel, s * 29, 123, 59, 5, 22, 3, 1, 0.28)
    }
    panel(
      shadow,
      0,
      17,
      [
        [-205, 93],
        [-196, 125],
        [-183, 125],
        [-161, 94],
      ],
      2,
    )
    panel(
      steel,
      0,
      9,
      [
        [-191, 121],
        [-183, 121],
        [-168, 99],
        [-173, 99],
      ],
      1,
    )
    box(ink, 0, 81, 139, 86, 15, 90, 5)
    for (let i = 0; i < 3; i++) box(navy, 0, 90, 115 + i * 24, 77, 11, 14, 2)
    panel(
      navy,
      0,
      105,
      [
        [168, 54],
        [195, 78],
        [278, 68],
        [376, -1],
        [361, -32],
        [168, -17],
      ],
      8,
    )
    panel(
      slate,
      0,
      78,
      [
        [174, 75],
        [215, 90],
        [274, 80],
        [364, 11],
        [364, -6],
        [230, 49],
      ],
      6,
    )
    panel(
      shadow,
      0,
      52,
      [
        [204, 92],
        [265, 88],
        [357, 22],
        [360, 5],
        [258, 63],
      ],
      4,
    )
    panel(
      graphite,
      0,
      41,
      [
        [209, 95],
        [262, 90],
        [349, 28],
        [346, 20],
        [257, 79],
      ],
      3,
    )
    for (let i = 0; i < 5; i++) box(shadow, 0, 89 - i * 10, 274 + i * 14, 33, 4, 8, 1, 0.62)
    for (const s of [-1, 1]) {
      panel(
        steel,
        s * 52,
        8,
        [
          [201, 74],
          [251, 67],
          [284, 47],
          [251, 58],
          [200, 68],
        ],
        2,
      )
      panel(
        ink,
        s * 55,
        9,
        [
          [208, 52],
          [270, 43],
          [343, -5],
          [277, 25],
          [208, 39],
        ],
        2,
      )
      panel(steel, s * 59, 3, [
        [208, 47],
        [249, 43],
        [250, 41],
        [211, 43],
      ])
      panel(
        steel,
        s * 61,
        2,
        [
          [195, 25],
          [259, 9],
          [294, -14],
          [237, 3],
        ],
        1,
      )
      panel(steel, s * 63, 1, [
        [247, -52],
        [357, -41],
        [330, -50],
        [274, -58],
      ])
      panel(
        slate,
        s * 59,
        6,
        [
          [209, -23],
          [278, -29],
          [329, -53],
          [246, -61],
        ],
        3,
      )
      panel(
        ink,
        s * 66,
        2,
        [
          [226, -34],
          [254, -32],
          [295, -41],
          [242, -40],
        ],
        1,
      )
      box(brass, s * 68, -37, 248, 3, 4, 18, 0, 0.08)
      panel(steel, s * 58, 2, [
        [233, 76],
        [254, 70],
        [244, 70],
        [222, 75],
      ])
      box(shadow, s * 43, -31, 368, 28, 72, 56, 8)
      disc(steel, s * 41, -29, 399, 6, 4, 6)
    }
    box(ink, 0, -13, 382, 70, 50, 36, 6)
    box(slate, 0, -14, 398, 64, 40, 16, 5)
    box(navy, 0, -14, 405, 46, 30, 10, 3)
    box(navy, 0, -68, 408, 93, 66, 88, 9)
    box(shadow, 0, -68, 445, 78, 53, 31, 6)
  })
  buildPart(body, glow, ({ box, panel }) => {
    for (const s of [-1, 1]) {
      panel(amber, s * 36, 3, [
        [-824, 4],
        [-709, 4],
        [-703, 0],
        [-819, 0],
      ])
      panel(amber, s * 52, 1, [
        [-439, 38],
        [-373, 42],
        [-360, 40],
        [-426, 36],
      ])
      box(amber, s * 31, 128, 61, 6, 5, 3, 0, 0.27)
      box(amber, s * 8, -11, 411, 17, 3, 2, 0, 0, 0, s * 0.5)
    }
  })
  markings(body)
  const bars = buildPart(body, glow, ({ box }) => {
    for (let i = 0; i < 5; i++) box(amber, -20 + i * 10, 95, 84, 6, 2, 6, 0, 0.62)
  })
  const colors = bars.geometry.attributes.color
  const active = new THREE.Color(amber),
    empty = new THREE.Color(navy)
  let previous = 5
  return function setCharge(charge) {
    const level = Math.ceil(clamp(charge, 0, 1) * 5)
    if (level === previous) return
    previous = level
    for (let i = 0; i < colors.count; i++) {
      const col = i < (colors.count * level) / 5 ? active : empty
      colors.setXYZ(i, col.r, col.g, col.b)
    }
    colors.needsUpdate = true
  }
}

// Ivory variant. Its tapered cowl and two-tone wing silhouette are fitted
// to the supplied first-person frame while preserving the Vesper side panels.
function makeIvory(shell, paint, glow) {
  const porcelain = 0xc8c6c4,
    white = 0xd2d0cc,
    pearl = 0xb2b0b4,
    vermilion = 0xdb2a36
  const smoke = 0x696970,
    gray = 0x838287,
    carbon = 0x29262c
  const satin = new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0x24252a, shininess: 23 })
  satin.userData.hard = true
  const inset = buildPart(shell, paint, ({ box, panel, disc, stud }) => {
    panel(
      shadow,
      0,
      46,
      [
        [-958, 20],
        [-886, 30],
        [-624, 29],
        [-585, -24],
        [-921, -24],
      ],
      5,
    )
    for (const s of [-1, 1]) {
      panel(
        navy,
        0,
        52,
        [
          [-953, 18 * s],
          [-918, 30 * s],
          [-838, 31 * s],
          [-807, 20 * s],
        ],
        4,
      )
      panel(
        graphite,
        s * 26,
        5,
        [
          [-838, 13],
          [-691, 12],
          [-673, -11],
          [-824, -11],
        ],
        2,
      )
      panel(
        ink,
        s * 29,
        3,
        [
          [-824, 6],
          [-703, 6],
          [-697, -3],
          [-818, -3],
        ],
        1,
      )
    }
    panel(
      shadow,
      0,
      79,
      [
        [-692, 21],
        [-641, 45],
        [-324, 48],
        [-246, 41],
        [-248, -65],
        [-603, -72],
      ],
      7,
    )
    panel(
      carbon,
      0,
      63,
      [
        [-604, 40],
        [-539, 42],
        [-233, 44],
        [-243, 23],
        [-603, 18],
      ],
      5,
    )
    for (let i = 0; i < 5; i++) box(ink, 0, 44, -478 + i * 33, 37, 4, 18, 1)
    panel(
      navy,
      0,
      91,
      [
        [-368, 31],
        [-271, 44],
        [-62, 60],
        [68, 59],
        [136, -49],
        [-27, -78],
        [-319, -81],
      ],
      7,
    )
    panel(
      ink,
      0,
      91,
      [
        [-264, 22],
        [151, 50],
        [265, -13],
        [197, -76],
        [-166, -82],
      ],
      5,
    )
    for (const s of [-1, 1]) {
      panel(
        ink,
        s * 46,
        6,
        [
          [-319, 24],
          [-235, 57],
          [-30, 51],
          [34, -2],
          [-222, -47],
          [-316, -30],
        ],
        4,
      )
      panel(
        slate,
        s * 51,
        6,
        [
          [-264, 28],
          [-216, 42],
          [-3, 40],
          [41, -21],
          [-212, -32],
          [-248, 0],
        ],
        3,
      )
      panel(edge, s * 57, 2, [
        [-226, 37],
        [-64, 37],
        [-93, 34],
        [-199, 32],
      ])
      panel(
        shadow,
        s * 44,
        9,
        [
          [4, 50],
          [168, 62],
          [203, 17],
          [105, -40],
          [48, -40],
        ],
        5,
      )
      for (let j = 0; j < 4; j++) box(graphite, s * 54, 12, 79 + j * 18, 5, 34, 8, 1, 0.35)
      disc(shadow, s * 58, 6, 29, 30, 6, 10, true)
      disc(steel, s * 62, 6, 29, 25, 4, 10, true)
      disc(carbon, s * 65, 6, 29, 22, 4, 10, true)
      panel(edge, s * 68, 2, [
        [29, 24],
        [33, 8],
        [43, 6],
        [33, 3],
        [29, -12],
        [25, 3],
        [15, 6],
        [25, 9],
      ])
    }
    stud(-60, 12, -216, 6)
    stud(-59, 9, -10, 5)
    // Dark fork behind the center mark.
    box(carbon, 0, 55, -348, 26, 40, 31, 3)
    box(pearl, 0, 70, -55, 76, 16, 140, 4)
    for (let i = 0; i < 3; i++) box(smoke, 0, 79, -87 + i * 28, 65, 3, 15, 1)
    for (const s of [-1, 1]) {
      box(shadow, s * 12, 74, -349, 6, 25, 20, 2)
      box(shadow, s * 9, 89, -349, 4, 15, 18, 1, 0, 0, s * 0.54)
    }
  })
  markings(shell, -57.6)
  const cowl = buildPart(shell, satin, ({ piece, panel, box, stud }) => {
    panel(
      white,
      0,
      75,
      [
        [-629, 29],
        [-603, 45],
        [-293, 43],
        [-278, 16],
        [-557, 21],
      ],
      6,
    )
    for (const s of [-1, 1]) {
      panel(
        porcelain,
        s * 43,
        9,
        [
          [-628, 21],
          [-589, 46],
          [-342, 46],
          [-293, 29],
          [-435, 27],
        ],
        4,
      )
      panel(
        pearl,
        s * 46,
        6,
        [
          [-592, -22],
          [-408, -25],
          [-370, -44],
          [-559, -49],
        ],
        3,
      )
      panel(
        white,
        s * 49,
        8,
        [
          [-331, 28],
          [-297, 51],
          [-242, 48],
          [-281, -34],
          [-316, -37],
        ],
        5,
      )
      panel(
        porcelain,
        s * 42,
        15,
        [
          [-275, 46],
          [-202, 49],
          [-10, 56],
          [81, 47],
          [-198, 43],
        ],
        5,
      )
      panel(
        porcelain,
        s * 51,
        7,
        [
          [-236, -40],
          [-28, -45],
          [6, -25],
          [6, -67],
          [-162, -67],
        ],
        3,
      )
      panel(vermilion, s * 58, 3, [
        [-174, -51],
        [-110, -51],
        [-128, -58],
        [-171, -58],
      ])
      panel(
        porcelain,
        s * 45,
        11,
        [
          [20, 51],
          [103, 62],
          [167, 48],
          [123, 37],
          [59, 35],
        ],
        4,
      )
      panel(vermilion, s * 54, 4, [
        [47, 52],
        [71, 53],
        [101, 39],
        [84, 39],
      ])
    }
    box(carbon, 0, 61, 102, 60, 31, 75, 4)
    box(gray, 0, 71, 101, 67, 21, 66, 4)
    // A broad graphite insert sits flush with the pale upper surface.
    panel(
      porcelain,
      0,
      54,
      [
        [139, 55],
        [193, 79],
        [370, 79],
        [447, 47],
        [447, -43],
        [351, -67],
        [140, -69],
      ],
      8,
    )
    box(white, 0, 68, 288, 67, 35, 217, 10)
    box(carbon, 0, 83, 288, 33, 14, 175, 6)
    panel(
      carbon,
      0,
      26,
      [
        [211, 87],
        [218, 88],
        [283, 90],
        [351, 90],
        [365, 86],
        [322, 83],
        [240, 83],
      ],
      2,
    )
    for (const s of [-1, 1]) {
      panel(
        pearl,
        s * 33,
        6,
        [
          [205, 69],
          [272, 70],
          [306, 57],
          [254, 58],
        ],
        2,
      )
      panel(smoke, s * 37, 4, [
        [252, 78],
        [263, 78],
        [275, 66],
        [267, 66],
      ])
      panel(
        white,
        s * 31,
        6,
        [
          [179, 34],
          [223, 48],
          [267, 29],
          [337, 13],
          [371, -27],
          [333, -49],
          [177, -28],
        ],
        4,
      )
      panel(vermilion, s * 34, 3, [
        [316, 13],
        [344, 2],
        [352, -6],
        [330, 0],
      ])
    }
    box(pearl, -54, 65, 200, 51, 16, 33, 3)
    box(smoke, -46, 72, 191, 37, 12, 26, 2)
    box(gray, -54, 65, 210, 46, 17, 15, 2)
    box(carbon, 0, 73, 145, 81, 21, 59, 5)
    box(smoke, 0, 80, 144, 75, 25, 53, 4)
    box(gray, 0, 76, 146, 78, 20, 47, 4)
    box(smoke, 0, 77, 175, 72, 15, 18, 2)
    box(carbon, 0, 77, 185, 67, 1, 3, 0.4)
    box(gray, 0, 72, 185, 73, 5, 3, 1)
    // Faceted front emblem and swept metallic wings.
    function face(color, z, thickness, coords, bevel = 0) {
      const shape = new THREE.Shape(coords.map(([x, y]) => new THREE.Vector2(x, y)))
      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: thickness,
        bevelEnabled: bevel > 0,
        bevelThickness: bevel,
        bevelSegments: 1,
        bevelSize: bevel,
      })
      piece(geo, color, 0, 0, z)
    }
    face(
      smoke,
      119,
      50,
      [
        [-37, 73],
        [-37, 91],
        [-25, 99],
        [0, 111],
        [25, 99],
        [37, 91],
        [37, 73],
      ],
      2,
    )
    face(
      gray,
      150,
      23,
      [
        [-36, 84],
        [-36, 94],
        [0, 115],
        [36, 94],
        [36, 84],
      ],
      1,
    )
    for (const s of [-1, 1]) {
      face(
        gray,
        61,
        40,
        [
          [s * 3, 89],
          [s * 51, 110],
          [s * 50, 101],
          [s * 27, 88],
        ],
        2,
      )
      face(
        pearl,
        70,
        35,
        [
          [s * 5, 96],
          [s * 49, 112],
          [s * 49, 108],
          [s * 21, 96],
        ],
        1,
      )
      box(pearl, s * 20, 109, 74, 8, 24, 19, 1.8)
      box(gray, s * 20, 111, 83, 7, 19, 6, 1)
    }
    face(carbon, 174, 2, [
      [-10, 104],
      [0, 114],
      [10, 104],
    ])
    face(vermilion, 176, 1, [
      [-8, 105],
      [0, 113],
      [8, 105],
    ])
    face(smoke, 177, 1, [
      [-6, 106],
      [0, 112],
      [6, 106],
    ])
    stud(-39, 11, 245, 5)
  })
  const accents = buildPart(shell, glow, ({ panel, box }) => {
    for (const s of [-1, 1]) {
      panel(amber, s * 32, 2, [
        [-817, 3],
        [-722, 3],
        [-718, 0],
        [-815, 0],
      ])
      box(0xffb2bb, s * 4, 109, 179, 1.1, 11, 1, 0, 0, 0, s * 0.75)
    }
    box(0xffb2bb, 0, 105.3, 179, 16, 1.1, 1)
  })
  // The swept front drops away behind the dark fork in the centered view.
  for (const mesh of [inset, cowl, accents]) {
    const pos = mesh.geometry.attributes.position
    for (let i = 0; i < pos.count; i++) pos.setY(i, pos.getY(i) - 0.066 * Math.max(0, -pos.getZ(i) - 257))
  }
}

// Sweep oval sections along the forearm and digits. Each row specifies the
// section centre, a radius, and optionally a second radius for a flatter pad.
function sweep(rows, sides = 12) {
  const path = rows.map((v) => new THREE.Vector3(...v))
  const axis = new THREE.Vector3().subVectors(path.at(-1), path[0]).normalize()
  const up = Math.abs(axis.y) > 0.86 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0)
  const across = new THREE.Vector3().crossVectors(up, axis).normalize()
  const outward = new THREE.Vector3().crossVectors(axis, across)
  const points = [],
    indices = []
  for (let j = 0; j < rows.length; j++) {
    const w = rows[j][3],
      h = rows[j][4] ?? w
    for (let i = 0; i < sides; i++) {
      const a = (i * 2 * PI) / sides
      points.push(
        path[j]
          .clone()
          .addScaledVector(across, w * cos(a))
          .addScaledVector(outward, h * sin(a)),
      )
      if (j) {
        const l = j * sides + i,
          r = j * sides + ((i + 1) % sides)
        indices.push(l - sides, r - sides, r, l - sides, r, l)
      }
    }
  }
  const k = points.length - sides
  for (let i = 1; i < sides - 1; i++) indices.push(0, i + 1, i, k, k + i, k + i + 1)
  const mesh = new THREE.BufferGeometry().setFromPoints(points)
  mesh.setIndex(indices)
  mesh.computeVertexNormals()
  return mesh
}

function makePulse(parent) {
  const flash = new THREE.Group()
  flash.position.z = -970
  parent.add(flash)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')
  const ramp = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  ramp.addColorStop(0, '#fff')
  ramp.addColorStop(0.11, '#fff6de')
  ramp.addColorStop(0.26, '#ffb962b8')
  ramp.addColorStop(0.46, '#ff712850')
  ramp.addColorStop(1, '#ff840000')
  ctx.fillStyle = ramp
  ctx.fillRect(0, 0, 128, 128)
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: new THREE.CanvasTexture(canvas),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  )
  flash.add(sprite)
  const mat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
  const burst = buildPart(flash, mat, ({ piece }) => {
    piece(new THREE.OctahedronGeometry(1).scale(45, 42, 262), light, 0, 0, -185)
    for (let i = 0; i < 9; i++) {
      const a = (i * PI * 2) / 9
      piece(
        new THREE.OctahedronGeometry(1).scale(6, 7, 102 + 45 * cos(i * 23)),
        light,
        74 * sin(a),
        -74 * cos(a),
        -83,
        0.68,
        0,
        a,
      )
    }
  })
  let life = 0
  flash.visible = false
  return {
    setOrigin(y, z) {
      flash.position.set(0, y, z)
    },
    trigger() {
      life = 1
      burst.rotation.z = Math.random() * PI
    },
    update(dt, ads, compact, visible, shotAge, crimson) {
      if (!visible) life = 0
      if (life && !compact && Number.isFinite(shotAge)) {
        // Keep the white accent short. Only the soft fringe lasts beyond it.
        life = 1 - smoothstep(shotAge, 0.013, 0.083)
      }
      flash.visible = life > 0
      if (life <= 0) return
      // A brief accent on the first displayed frame, clear of the center dot.
      const size = compact ? 0.69 : 1 - 0.32 * ads
      // Restrict the rose-colored fringe to the red crystal finish.
      sprite.material.color.setHex(crimson ? 0xff456d : 0xffffff)
      mat.color.setHex(crimson ? 0xff95be : 0xffffff)
      sprite.scale.setScalar((crimson ? 427 : 325) * life * size)
      sprite.material.opacity = life * (1 - 0.24 * ads)
      burst.scale.set(size, size, size * (0.7 + 0.3 * life))
      mat.opacity = compact ? sprite.material.opacity : sprite.material.opacity * life
      if (compact || !Number.isFinite(shotAge)) life = Math.max(0, life - dt / 0.042)
    },
  }
}

// The project recording shows two distinct timescales: a sharp dip under
// the flash, then a diagonal sweep strongest on the camera-side ornament.
// Evaluate from simulation age, so a long frame cannot weaken a new pulse.
const sweepAt = (t) => smoothstep(t, 0.003, 0.095) * (1 - smoothstep(t, 0.104, 0.202))
function primaryResponse(group, { shotAge: t, shotGap = Infinity, shotLean = 0 }, ads, offAxis) {
  if (!(t >= 0 && t < 0.315)) return
  const snap = 1 - smoothstep(t, 0.005, 0.062)
  // Carry only the live part of the preceding sweep. The extra movement
  // on close repeats is bounded even over a long uninterrupted sequence.
  const sweep = sweepAt(t) + sweepAt(t + shotGap)
  const chain = 1 - smoothstep(shotGap, 0.102, 0.253)
  const follow = chain * smoothstep(t, 0.012, 0.064) * (1 - smoothstep(t, 0.068, 0.124))
  const pressure = smoothstep(t, 0.002, 0.057) * (1 - smoothstep(t, 0.202, 0.315))
  const settle = smoothstep(t, 0.077, 0.18) * (1 - smoothstep(t, 0.205, 0.311))
  const drift = clamp(shotLean, -1, 1) * chain * (1 - smoothstep(t, 0.098, 0.255))
  const { position, rotation } = group
  position.x += offAxis * (-0.0015 * snap + 0.01 * sweep + 0.017 * follow + 0.006 * drift)
  position.y -= offAxis * (0.008 * snap + 0.006 * pressure + 0.008 * settle + 0.002 * follow)
  position.z += offAxis * (0.012 * snap + 0.013 * sweep + 0.026 * follow)
  rotation.x -= offAxis * (0.006 * snap + 0.001 * sweep + 0.004 * settle + 0.005 * follow)
  rotation.y += offAxis * (0.002 * snap - 0.002 * sweep - 0.005 * follow - 0.017 * drift)
  rotation.z += offAxis * (-0.008 * snap - 0.007 * sweep + 0.017 * follow - 0.033 * drift)
  // When centered, use depth and a slight pitch only. Moving the camera
  // and the sight laterally here would double the apparent aim response.
  position.z += ads * (0.011 * snap + 0.005 * sweep + 0.002 * pressure)
  rotation.x += ads * (0.007 * snap + 0.002 * sweep)
}

export function createViewmodel() {
  const group = new THREE.Group()
  const carrier = new THREE.Group(),
    shell = new THREE.Group()
  group.scale.setScalar(0.001)
  group.add(carrier)
  shell.name = 'VESPER 7'
  carrier.add(shell)
  const paint = new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0x44516a, shininess: 44 })
  paint.userData.hard = true
  paint.map = brushedFinish()
  paint.color.setScalar(1.51)
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true })
  const violet = paint.clone()
  violet.color.setRGB(1.36, 1.08, 1.91)
  const setCharge = makeShell(shell, violet, glow)
  const lit = addPrisms(shell, buildPart, paint)
  const ivory = new THREE.Group()
  ivory.visible = false
  carrier.add(ivory)
  const grove = new THREE.Group()
  grove.name = 'Garnet'
  carrier.add(grove)
  const animateGrove = createGrove(grove, buildPart, paint)
  let white = false,
    skin = 0
  const connector = buildPart(carrier, paint, ({ box }) => {
    box(shadow, 0, -131, 66, 92, 184, 96, 22)
    box(slate, 0, -218, 66, 96, 16, 98, 5)
  })
  const poseKit = createFieldKit(group, buildPart, sweep, paint, grove)
  const equipPose = new Float64Array(6)
  const pulse = makePulse(group)
  let phase = 0,
    custom = null

  function setIvory(enabled) {
    skin = Number(enabled)
    white = skin === 1
    if (white && !ivory.children.length) makeIvory(ivory, paint, glow)
    ivory.visible = white && !custom
    connector.visible = !custom
    shell.visible = skin === 2 && !custom
    grove.visible = skin === 0 && !custom
  }

  setIvory(0)
  function setCustom(model, role = 'prop') {
    if (role !== 'prop') return poseKit.setCustom(role, model)
    if (custom) carrier.remove(custom)
    custom = model
    setIvory(skin)
    if (model) carrier.add(model)
  }

  // Fit the top of each silhouette to the lower edge of the HUD brackets.
  // Each pair is height and forward depth in local metres. On a narrow
  // screen, the foremost ornament of skin 2 projects above the rear crest.
  const crests = [
    [[0.1042, 0.622]],
    [[0.0895, 0.357]],
    [
      [0.127, 0.198],
      [0.077, 0.622],
      [0.036, 0.94],
    ],
  ]
  const scopeDepth = 0.547
  function scopedDrop(handFovScale) {
    const slope = 0.074 * 2 * Math.tan(PI / 6) * handFovScale
    if (custom) return 0.155 + slope * (scopeDepth + 0.96)
    let drop = 0
    for (const [height, depth] of crests[skin]) {
      drop = Math.max(drop, height + slope * (scopeDepth + depth))
    }
    return drop
  }

  function update(dt, elapsed, motion = {}, handFovScale = 1) {
    const {
      moving = 0,
      sprint = 0,
      recoil = 0,
      reload = 0,
      airborne = 0,
      charge = 1,
      inspect = 0,
      left = false,
      slot = 1,
      swap = 0,
      ability = 0,
      swayX = 0,
      swayY = 0,
      strafe = 0,
      land = 0,
      crouch = 0,
      stride = dt * moving * 5.4,
    } = motion
    const compact = slot === 2,
      relay = slot === 3,
      blades = skyHands(motion)
    const drop = castDrop(motion)
    carrier.visible = slot === 1 && !blades
    const ads = carrier.visible ? (motion.ads ?? 0) : 0
    pulse.setOrigin(compact || !ivory.visible ? 0 : -46, compact ? -364 : -970)
    const mark = (ivory.visible ? ivory : shell).userData.wordmark
    mark.repeat.x = left ? -1 : 1
    mark.offset.x = left ? 1 : 0
    // Close lateral travel before the zoom finishes. The pose follows the
    // camera directly; there is no second smoothing pass on look input.
    const idle = 1 - ads
    const offAxis = idle * idle * (1 + 0.8 * ads)
    const bob = moving * offAxis * (1 - airborne) * (1 - 0.45 * crouch)
    if (dt > 0) phase = (phase + (stride * PI) / 1.9) % (2 * PI)
    const reach = smoothstep(reload, 0, 0.37) * (1 - smoothstep(reload, 0.58, 0.91))
    const seat = sin(smoothstep(reload, 0.76, 0.94) * PI)
    const display = smoothstep(inspect, 0, 0.28) * (1 - smoothstep(inspect, 0.74, 1))
    const examine = relay ? display : 0
    const roll = examine * sin(inspect * PI * 2.3 - 0.5)
    const sway = offAxis * (1 - display) * (1 - swap)
    const side = (left ? -1 : 1) * sway
    const timedPrimary = carrier.visible && motion.shotAge !== undefined
    const kick = timedPrimary ? 0 : recoil * (1 - 0.58 * ads)
    const dip = land * (0.2 + 1.16 * sin(2 * PI * (1 - land))) * sway
    // Preserve the original centered view while giving each tool a distinct
    // idle balance. A swap travels below the frame before changing silhouette.
    const star = carrier.visible && (shell.visible || grove.visible)
    const isGrove = star && grove.visible
    group.position.set(
      (relay ? 0.323 : compact ? 0.334 : isGrove ? 0.369 : star ? 0.36 : 0.374) * offAxis +
        bob * sin(phase) * 0.006 -
        0.032 * sprint -
        0.29 * examine -
        (0.004 * swayX + 0.007 * strafe) * side +
        0.065 * ability +
        0.067 * swap,
      (relay ? -0.158 : compact ? -0.185 : isGrove ? -0.222 : star ? -0.213 : -0.236) * idle -
        (ads ? scopedDrop(handFovScale) * ads : 0) +
        idle * (cos(elapsed * 2) * 0.0013 - 0.012 * airborne) -
        bob * cos(2 * phase) * 0.004 -
        0.019 * dip +
        0.004 * kick -
        0.032 * sprint +
        0.054 * examine +
        0.013 * seat -
        0.56 * swap -
        0.108 * ability +
        swayY * sway * 0.0045,
      (relay ? -0.802 : compact ? -0.841 : isGrove ? -0.764 : star ? -0.63 : -0.68) * idle -
        scopeDepth * ads +
        0.031 * kick -
        0.105 * examine +
        0.018 * roll -
        0.05 * swap,
    )
    group.rotation.set(
      (relay ? -0.3 : compact ? 0.05 : 0.074) * idle +
        (compact ? 0.049 : 0.029) * kick -
        0.012 * dip -
        0.09 * sprint +
        0.106 * examine +
        0.034 * roll +
        0.044 * seat -
        0.19 * swap -
        0.08 * ability +
        0.009 * swayY * sway,
      (compact ? -0.01 : 0.038) * offAxis +
        0.125 * sprint +
        0.22 * examine +
        0.06 * roll +
        0.19 * swap +
        (0.011 * swayX - 0.004 * strafe) * side,
      (relay ? 0.34 : -0.042) * offAxis +
        0.009 * kick -
        0.165 * sprint +
        bob * 0.009 * cos(phase) -
        0.41 * roll -
        0.23 * examine -
        0.43 * swap -
        0.23 * ability +
        (0.014 * swayX + 0.018 * strafe) * side,
      'YXZ',
    )
    if (!blades && !relay) {
      applyEquip(group, motion, false, equipPose)
      applyDisplay(group, motion, equipPose)
    }
    if (timedPrimary) primaryResponse(group, motion, ads, offAxis)
    group.position.y -= 0.56 * drop
    group.rotation.x -= 0.16 * drop
    // The two free hands are animated in camera space, outside the carrier.
    const kitMotion =
      relay && !blades
        ? {
            ...motion,
            moving: bob,
            swap: Math.max(swap, drop),
            swayX: -(0.7 * swayX + 0.38 * strafe) * side,
            swayY: 0.65 * swayY * sway - 1.25 * dip,
          }
        : motion
    poseKit(elapsed, kitMotion, display, roll, reach, seat, phase, ivory.visible)
    if (carrier.visible && shell.visible) {
      setCharge(reload > 0 ? smoothstep(reload, 0.25, 0.84) : charge)
      lit(elapsed, recoil)
    }
    if (isGrove) animateGrove(elapsed, recoil, display, charge)
    pulse.update(dt, ads, compact, !relay && !blades && swap < 0.58, motion.shotAge, isGrove)
    glow.color.setScalar(1 + 0.05 * cos(elapsed * 3) + recoil * 0.6 - 0.52 * reach)
  }
  update(0, 0)
  const equipped = () => [custom || [grove, ivory, shell][skin], ...poseKit.getKit()]
  return { group, update, fire: pulse.trigger, setCustom, setIvory, equipped }
}
