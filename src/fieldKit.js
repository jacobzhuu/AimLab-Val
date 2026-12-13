import * as T from 'three'

const { PI, sin, cos } = Math
const ink = 0x0f1522,
  shadow = 0x1c2332,
  navy = 0x2c3953,
  slate = 0x52637e
const edge = 0xa0afc2,
  pearl = 0xd0d7df,
  brass = 0xc5884f
const colors = [0x43cdd8, 0xff873e, 0xae88ff]
const halo = [0x89fff3, 0xffdb87, 0xe7caff]
const forward = new T.Vector3(0, 0, 1)

function branch(parent, name, x = 0, y = 0, z = 0) {
  const node = new T.Group()
  node.name = name
  node.position.set(x, y, z)
  parent.add(node)
  return node
}

function cloth() {
  const pixels = new Uint8Array(128 * 128 * 4)
  for (let i = 0; i < pixels.length; i += 4) {
    const x = (i / 4) % 128,
      y = Math.floor(i / 512)
    const weave = ((x + y) & 3) === 0 ? 21 : (x - y) & 7
    pixels.fill(247 - weave - ((x * 71 + 9 * y * x) % 13), i, i + 3)
    pixels[i + 3] = 255
  }
  const map = new T.DataTexture(pixels, 128, 128)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return new T.MeshPhongMaterial({ vertexColors: true, map, shininess: 15, specular: 0x262833 })
}

export function createFieldKit(parent, buildPart, sweep, paint) {
  const fabric = cloth()
  const accent = new T.MeshPhongMaterial({ vertexColors: true, shininess: 24, specular: 0x485776 })
  const light = new T.MeshBasicMaterial({ vertexColors: true })
  let previousAvatar = -1

  function arm(side) {
    // Both gloves share the same palm coordinates. Reflect the right palm only
    // so forearm orientation can be solved without reflected quaternions.
    const wrist = branch(parent, side < 0 ? 'support wrist' : 'lead wrist')
    const palm = branch(wrist, 'glove')
    if (side > 0) palm.scale.x = -1
    const sleeve = branch(wrist, 'sleeve')
    const thumb = branch(palm, 'thumb', 2, 61, -57)
    buildPart(palm, fabric, ({ piece, box }) => {
      piece(
        sweep(
          [
            [-3, 0, 20, 46, 43],
            [10, 9, -20, 64, 50],
            [42, 14, -57, 79, 51],
            [63, 19, -104, 66, 42],
            [68, 20, -142, 43, 34],
            [66, 19, -159, 26, 23],
          ],
          16,
        ),
        navy,
      )
      piece(
        sweep([
          [-5, 13, -7, 32],
          [-6, 36, -34, 48, 53],
          [9, 57, -60, 43, 44],
          [21, 68, -93, 29],
        ]),
        shadow,
      )
      box(navy, -30, 38, -29, 41, 53, 84, 15, 0.32, 0.04, -0.18)
      box(ink, -45, 39, -30, 17, 45, 68, 8, 0.32, 0.04, -0.18)
      for (let i = 0; i < 6; i++) box(edge, -54, 17 + i * 3, -49 + i * 9, 3, 2, 5, 0, 0.32)
      for (let j = 0; j < 3; j++)
        box(slate, -29, 73 - j * 6, -67 + 8 * j, 35, 10, 26, 4, 0.32, -0.12, -0.26)
    })
    buildPart(palm, accent, ({ box }) => {
      box(0xadbdcd, -54, 40, -33, 3, 28, 43, 1, 0.32, 0.04, -0.17)
      for (let j = 0; j < 3; j++) box(0xffffff, -41, 70 - 6 * j, -65 + 8 * j, 11, 9, 6, 1, 0.32)
    })
    buildPart(thumb, fabric, ({ piece }) => {
      piece(
        sweep([
          [0, 0, 0, 31],
          [11, 23, -17, 30],
          [19, 37, -28, 29],
          [26, 49, -45, 23],
        ]),
        navy,
      )
      piece(
        sweep([
          [14, 29, -22, 30],
          [17, 35, -28, 31],
          [22, 40, -33, 29],
        ]),
        slate,
      )
      piece(
        sweep([
          [20, 36, -31, 26],
          [27, 51, -46, 25],
          [37, 64, -69, 23],
          [39, 67, -85, 20],
          [39, 66, -94, 15],
          [38, 65, -100, 8],
          [38, 64, -102, 1],
        ]),
        0xba7150,
      )
      piece(
        sweep([
          [32, 77, -62, 6, 3],
          [35, 84, -71, 13, 5],
          [37, 85, -84, 12, 5],
          [39, 82, -90, 7, 4],
        ]),
        0xe7a37b,
      )
    })
    // Separate knuckle and distal hinges keep fingertips in contact during the
    // idle pose; they extend in sequence as the hand opens for a gesture.
    const digits = []
    for (let i = 0; i < 4; i++) {
      const knuckle = branch(palm, 'knuckle ' + i, 54 - 5 * (i === 3), 19, -137 + 36 * i)
      const joint = branch(knuckle, 'finger ' + i, 62, -4, 0)
      const size = [0.99, 1.03, 0.98, 0.88][i]
      knuckle.scale.setScalar(size)
      buildPart(knuckle, fabric, ({ piece, box }) => {
        piece(
          sweep([
            [-18, 3, 0, 17],
            [1, 0, 0, 21],
            [23, -4, 0, 21],
            [51, -5, 0, 19],
            [65, -3, 0, 18],
          ]),
          shadow,
        )
        box(navy, 26, -20, 0, 52, 12, 28, 6, 0, 0, -0.08)
        box(slate, 40, -25, 0, 7, 3, 21, 1)
      })
      buildPart(joint, fabric, ({ piece, box }) => {
        piece(
          sweep([
            [-13, 0, 0, 19],
            [7, 0, 0, 19],
            [28, 2, 0, 18],
            [44, 3, 0, 17],
          ]),
          navy,
        )
        box(slate, 15, -16, 0, 24, 9, 26, 4, 0, 0, 0.08)
        piece(
          sweep([
            [33, 1, 0, 18],
            [40, 3, 0, 20],
            [44, 4, 0, 18],
          ]),
          shadow,
        )
        piece(
          sweep([
            [41, 2, 0, 16],
            [57, 8, 0, 16],
            [73, 18, 0, 14],
            [81, 24, 0, 10],
            [85, 27, 0, 3],
          ]),
          0xc48061,
        )
      })
      digits.push({ knuckle, joint })
    }

    buildPart(sleeve, fabric, ({ piece, box }) => {
      function band(color, rows) {
        piece(
          sweep(
            rows.map(([z, r, h = r]) => [0, 0, z, r, h]),
            20,
          ),
          color,
        )
      }
      band(0xbf795b, [
        [-19, 48],
        [33, 54],
        [91, 60],
        [149, 64, 67],
        [222, 71, 76],
        [260, 78],
      ])
      // Overlapping cuff panels stay attached while the wrist rotates.
      band(0x1a333b, [
        [55, 61],
        [64, 65],
        [99, 64],
        [142, 72],
        [163, 70],
        [212, 80],
      ])
      band(0x273b47, [
        [55, 62],
        [61, 67],
        [72, 67],
        [77, 64],
      ])
      band(0x101e2b, [
        [93, 65],
        [101, 68],
        [120, 69],
        [148, 75],
        [158, 72],
      ])
      band(0x36515d, [
        [143, 74],
        [147, 75],
        [150, 74],
      ])
      band(ink, [
        [-21, 52],
        [4, 60],
        [31, 61],
        [37, 57],
      ])
      band(slate, [
        [-10, 60],
        [-5, 63],
        [0, 61],
      ])
      band(navy, [
        [4, 62],
        [10, 64],
        [20, 63],
        [24, 61],
      ])
      band(shadow, [
        [196, 72],
        [214, 80],
        [227, 86],
        [318, 94],
        [549, 109],
      ])
      band(navy, [
        [230, 85],
        [241, 97],
        [256, 96],
        [275, 92],
        [300, 99],
        [340, 106],
        [380, 104],
        [550, 116],
      ])
      band(slate, [
        [235, 88],
        [241, 99],
        [245, 98],
      ])
      band(ink, [
        [264, 95],
        [274, 96],
        [280, 95],
      ])
      for (let j = 0; j < 32; j++) {
        const a = (PI * j) / 16
        box(edge, 96 * cos(a), 96 * sin(a), 274, 8, 3, 2, 0, 0, 0, a + PI / 2)
      }
      for (let j = 0; j < 3; j++) box(slate, 0, 100 + 3 * j, 304 + 14 * j, 61, 8, 6, 2, 0.13, 0.16)
    })
    buildPart(sleeve, accent, ({ piece, box }) => {
      function trim(z, r, d) {
        piece(
          sweep(
            [
              [0, 0, z, r - 1],
              [0, 0, z + 2, r + 2],
              [0, 0, z + d, r + 2],
              [0, 0, z + d + 1, r - 1],
            ],
            20,
          ),
          0xfafaff,
        )
      }
      trim(18, 62, 7)
      trim(249, 97, 8)
      trim(285, 95, 4)
      box(0xffffff, 0, 106, 367, 15, 7, 81, 2, -0.04, 0.16)
    })

    const ornaments = ['tide', 'braid', 'orbit'].map((name) => branch(sleeve, name))
    buildPart(ornaments[0], paint, ({ piece, box }) => {
      piece(
        sweep(
          [
            [0, 0, 42, 56],
            [0, 0, 49, 61],
            [0, 0, 89, 64],
            [0, 0, 97, 60],
          ],
          24,
        ),
        shadow,
      )
      box(slate, 0, 58, 72, 73, 20, 59, 8)
      box(ink, 0, 67, 72, 66, 13, 54, 6)
      box(navy, 0, 73, 72, 54, 5, 45, 2)
      for (const s of [-1, 1]) box(edge, s * 34, 67, 72, 5, 8, 22, 1)
    })
    buildPart(ornaments[0], light, ({ piece, box }) => {
      piece(new T.TorusGeometry(16, 1.6, 6, 26, PI * 1.64), 0xffffff, 0, 77, 72, PI / 2, 0.4)
      box(0xffffff, 0, 77, 68, 3, 2, 12, 1, 0, 0.28)
      box(0xffffff, 5, 77, 72, 13, 2, 3, 1, 0, 0.57)
      box(0xffffff, -22, 77, 72, 2, 2, 15)
    })
    buildPart(ornaments[1], paint, ({ piece }) => {
      piece(
        sweep(
          [
            [0, 0, 44, 57],
            [0, 0, 52, 63],
            [0, 0, 69, 63],
            [0, 0, 76, 60],
          ],
          20,
        ),
        0xb94b30,
      )
      for (let k = 0; k < 2; k++) {
        const pts = []
        for (let i = 0; i < 72; i++) {
          const a = (PI * i) / 36,
            r = 62 + 1.9 * cos(12 * a + k * PI)
          pts.push(new T.Vector3(r * cos(a), r * sin(a), 93 + 3.5 * sin(12 * a + k * PI)))
        }
        piece(
          new T.TubeGeometry(new T.CatmullRomCurve3(pts, true), 96, 4, 6, true),
          k ? 0x2b625b : 0x9cd8bd,
        )
      }
      for (let i = -3; i <= 3; i++)
        piece(
          new T.IcosahedronGeometry(i ? 7 : 12, 1),
          i ? shadow : brass,
          64 * sin(i * 0.24),
          64 * cos(i * 0.24),
          107,
        )
    })
    buildPart(ornaments[2], paint, ({ piece }) => {
      for (const z of [47, 76, 104]) piece(new T.TorusGeometry(62, 6, 6, 26), 0x52456b, 0, 0, z, 0.17, 0.08)
      piece(new T.OctahedronGeometry(20), 0xa37cde, 0, 67, 82, 0.26)
    })
    buildPart(ornaments[2], light, ({ piece }) => {
      for (const i of [-1, 1]) piece(new T.OctahedronGeometry(8), 0xffffff, i * 25, 59, 85)
      piece(new T.TorusGeometry(17, 2, 6, 18), 0xffffff, 0, 71, 82, 1.33)
    })

    const direction = new T.Vector3(),
      rotation = new T.Quaternion()
    return {
      wrist,
      pose(avatar, spread, time, indexTap, wristAngle, roll, tucked = 0) {
        ornaments.forEach((node, i) => {
          node.visible = i === avatar
        })
        thumb.rotation.x = 0.23 * spread + 0.02 * sin(time * 3) - 0.12 * indexTap
        thumb.rotation.z = -0.47 * spread
        for (let i = 0; i < 4; i++) {
          const { knuckle, joint } = digits[i]
          knuckle.rotation.z =
            0.19 + 0.015 * i - spread * (0.29 - i * 0.035) + 0.06 * (i === 0 ? indexTap : 0)
          knuckle.rotation.y = (1.5 - i) * 0.23 * spread
          joint.rotation.z =
            (0.95 + 0.07 * i) * (1 - 0.96 * spread) +
            0.028 * sin(3 * time + i) +
            (i === 0 ? 0.12 * indexTap : 0)
        }
        // A separate elbow target stops the sleeve following the palm's roll.
        direction
          .set(side * (0.73 - 0.19 * wristAngle - 0.61 * tucked), -0.66 - 0.22 * wristAngle, 0.87)
          .normalize()
        rotation.copy(parent.quaternion).multiply(wrist.quaternion).invert()
        sleeve.quaternion.setFromUnitVectors(forward, direction).premultiply(rotation)
        sleeve.rotateZ(side * (0.08 + roll))
        sleeve.scale.z = 1.08 + wristAngle * 0.14
      },
    }
  }

  const support = arm(-1),
    lead = arm(1)
  const signal = branch(support.wrist, 'hand signal', 102, 111, -93)
  const core = buildPart(signal, light, ({ piece }) => {
    piece(new T.OctahedronGeometry(24), 0xffffff)
    for (let j = 0; j < 3; j++)
      piece(
        new T.TorusGeometry(36 + j * 8, 1.25, 6, 34, PI * 1.62),
        0xffffff,
        0,
        0,
        0,
        PI / 2 + j * 0.25,
        0,
        j * 0.6,
      )
  })
  const compact = branch(parent, 'ARC 2')
  const beacon = branch(parent, 'RELAY')
  makeArc(compact, buildPart, paint, light)
  const rings = makeRelay(beacon, buildPart, paint, light)
  const inverse = new T.Quaternion(),
    world = new T.Vector3()
  const handOrientation = new T.Quaternion(),
    rotation = new T.Euler()
  function update(
    time,
    { avatar = 0, slot = 1, ability = 0, ads = 0, swap = 0, recoil = 0, moving = 0, swayX = 0 },
    examine,
    roll,
    reach,
    seat,
    phase,
    ivory,
  ) {
    if (avatar !== previousAvatar) {
      accent.color.setHex(colors[avatar] ?? colors[0])
      light.color.setHex(halo[avatar] ?? halo[0])
      previousAvatar = avatar
    }
    compact.visible = slot === 2
    beacon.visible = slot === 3
    if (beacon.visible) {
      rings.rotation.y = time * 1.63 + examine * 2.6
      rings.position.y = 102 + 6 * sin(time * 3.8)
      rings.rotation.z = 0.12 * sin(time * 2.1)
    }
    lead.wrist.position.set(94, -194, -24)
    lead.wrist.rotation.set(PI / 2, 0.03 * recoil + 0.02 * examine, 0.02 * roll)
    lead.pose(avatar, 0.1 * swap, time, recoil, examine, 0.09 * recoil + 0.08 * roll)

    const tuck = ivory && slot === 1 ? ads : 0
    const hand = support.wrist
    const free = slot === 1 ? 0 : slot === 2 ? 0.12 * examine : 1
    hand.position.set(slot === 2 ? -105 : -112, slot === 2 ? -173 : -124, slot === 2 ? -43 : -374)
    hand.position.x -= reach * 104 + 16 * examine
    hand.position.y -= reach * 98 + 15 * examine - seat * 8
    hand.position.z += reach * (slot === 2 ? 35 : 227)
    hand.rotation.set(
      0.08 * examine - 0.21 * reach,
      0.13 * roll + 0.42 * reach,
      0.19 * tuck - 0.32 * reach - 0.07 * roll,
    )
    const blend = Math.max(ability, free)
    if (blend > 0) {
      // Pin the lifted hand to camera space while the other arm dips.
      inverse.copy(parent.quaternion).invert()
      world.set(
        -351 + 68 * ability + moving * 25 * sin(phase),
        -327 + 167 * ability + moving * 20 * cos(phase) - 340 * swap,
        -654 - 27 * ability,
      )
      world.addScaledVector(parent.position, -1000).applyQuaternion(inverse)
      hand.position.lerp(world, blend)
      rotation.set(-0.15 + 0.22 * ability, -0.22 + 0.07 * swayX, -0.22 + 0.23 * ability, 'YXZ')
      handOrientation.setFromEuler(rotation).premultiply(inverse)
      hand.quaternion.slerp(handOrientation, blend)
    }
    const spread = Math.min(1, 0.09 * examine + 0.25 * reach + 0.17 * free + ability)
    support.pose(
      avatar,
      spread,
      time,
      seat + 0.12 * recoil,
      examine + 0.38 * ability,
      0.18 * reach + 0.15 * roll,
      slot === 1 ? (1 - ability) * (1 - ads) * (1 - examine) * (1 - reach) : 0,
    )
    signal.visible = ability > 0.11
    if (signal.visible) {
      signal.scale.setScalar(T.MathUtils.smoothstep(ability, 0.11, 0.84))
      core.rotation.y = 4.8 * time
      signal.position.y = 117 + 8 * sin(7 * time)
    }
  }
  return update
}

function makeArc(node, buildPart, paint, light) {
  // An open optical pod around a glowing ceramic core.
  buildPart(node, paint, ({ piece, box, panel, disc }) => {
    box(shadow, 0, -130, 63, 102, 215, 102, 32)
    box(slate, 0, -235, 63, 105, 22, 108, 9)
    panel(
      navy,
      0,
      100,
      [
        [-382, 14],
        [-352, 50],
        [-138, 65],
        [53, 61],
        [127, 25],
        [116, -52],
        [66, -67],
        [-19, -60],
        [-56, -89],
        [-211, -68],
        [-361, -40],
      ],
      9,
    )
    for (const s of [-1, 1]) {
      panel(
        pearl,
        s * 49,
        19,
        [
          [-380, 27],
          [-310, 51],
          [-147, 63],
          [-196, 25],
          [-280, -23],
          [-367, -22],
        ],
        6,
      )
      panel(
        slate,
        s * 57,
        9,
        [
          [-301, -37],
          [-123, 47],
          [82, 38],
          [100, 6],
          [25, 13],
          [-181, -38],
        ],
        4,
      )
      panel(
        shadow,
        s * 60,
        7,
        [
          [-123, 41],
          [64, 40],
          [29, 23],
          [-136, 21],
        ],
        3,
      )
      disc(shadow, s * 62, -3, -70, 43, 14, 24, true)
      disc(edge, s * 68, -3, -70, 36, 8, 24, true)
      disc(ink, s * 70, -3, -70, 30, 9, 24, true)
      box(ink, s * 44, 61, 18, 16, 38, 97, 4)
      box(edge, s * 47, 77, 32, 12, 12, 74, 3)
      for (let i = 0; i < 4; i++) box(navy, s * 63, 21, -335 + i * 22, 4, 21, 7, 1, -0.2)
    }
    box(pearl, 0, 48, -40, 71, 45, 152, 9)
    box(slate, 0, 27, 94, 107, 63, 75, 13)
    box(ink, 0, 28, 127, 81, 43, 23, 7)
    disc(ink, 0, 0, -363, 46, 60, 20)
    piece(new T.TorusGeometry(48, 10, 7, 18), edge, 0, 0, -389)
  })
  buildPart(node, light, ({ box, piece, disc }) => {
    for (const s of [-1, 1]) {
      disc(0xffffff, s * 76, -3, -70, 17, 4, 8, true)
      box(0xffffff, s * 49, 74, 71, 7, 9, 4, 1)
      box(0xffffff, s * 57, 34, -36, 4, 7, 126, 1)
    }
    piece(new T.TorusGeometry(43, 4, 5, 22), 0xffffff, 0, 0, -393)
    for (let i = -2; i <= 2; i++) box(0xffffff, 14 * i, 28, 139, 8, 15, 3, 1)
  })
}

function makeRelay(node, buildPart, paint, light) {
  const rings = branch(node, 'signal rings', 0, 102, 66)
  buildPart(node, paint, ({ piece }) => {
    const band = (color, y, r, h) => piece(new T.CylinderGeometry(r, r, h, 20), color, 0, y, 66)
    band(shadow, -128, 44, 268)
    band(slate, -258, 50, 16)
    band(edge, -264, 48, 6)
    band(navy, 7, 56, 34)
    band(pearl, 21, 57, 14)
    band(slate, 29, 52, 8)
    band(ink, 35, 42, 17)
    band(pearl, 38, 34, 20)
    for (let i = 0; i < 5; i++) band(i % 2 ? navy : slate, -209 + i * 40, 46, 10)
  })
  buildPart(node, light, ({ piece }) => {
    piece(new T.CylinderGeometry(55, 55, 7, 20), 0xffffff, 0, 14, 66)
    piece(new T.CylinderGeometry(31, 31, 9, 20), 0xffffff, 0, 49, 66)
    piece(new T.CylinderGeometry(47, 47, 7, 20), 0xffffff, 0, -253, 66)
  })
  buildPart(rings, light, ({ piece }) => {
    piece(new T.IcosahedronGeometry(26, 0), 0xffffff)
    for (let j = 0; j < 3; j++)
      piece(
        new T.TorusGeometry(48 + j * 9, 2.2, 6, 42, PI * 1.59),
        0xffffff,
        0,
        0,
        0,
        PI / 2 + j * 0.42,
        0.6 * j,
        j * 0.73,
      )
  })
  buildPart(rings, paint, ({ piece }) => {
    for (let i = 0; i < 3; i++)
      piece(new T.OctahedronGeometry(10), brass, 66 * cos((2 * i * PI) / 3), 0, 66 * sin((2 * i * PI) / 3))
  })
  return rings
}
