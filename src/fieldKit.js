import { buildTide, buildStorm } from './tides.js'
import * as T from 'three'

const { PI, sin, cos } = Math
const ink = 0x0d121a,
  shadow = 0x101d26,
  navy = 0x23373f,
  slate = 0x3b525d,
  edge = 0x7897a2,
  pearl = 0xedece4,
  brass = 0xe0ad59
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
  accent.color.setHex(0x53dbe8)
  light.color.setHex(0x92fff6)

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
      box(navy, -28, 36, -32, 38, 56, 86, 13, 0.33, 0.03, -0.15)
      box(ink, -46, 34, -32, 6, 33, 62, 2, 0.33, 0.03, -0.15)
      for (let j = 0; j < 3; j++) box(ink, -19, 69 - j * 6, -74 + j * 11, 31, 7, 21, 3, 0.28, -0.14, -0.32)
    })
    // White chevron and cyan-bound cuffs follow the reference gloves.
    buildPart(palm, paint, ({ box, panel }) => {
      panel(
        0xcad9dc,
        -50,
        3,
        [
          [-55, 48],
          [-19, 46],
          [-31, 38],
          [-14, 22],
          [-36, 29],
        ],
        1,
      )
      box(0xd8e9ea, 28, -31, -76, 14, 4, 58, 1, 0, 0.44, 0.08)
      box(0xb1cdd4, 45, -31, -80, 12, 4, 48, 1, 0, -0.45, 0.08)
    })
    buildPart(thumb, fabric, ({ piece }) => {
      piece(
        sweep(
          [
            [15, 32, -28, 27],
            [19, 38, -33, 29],
            [23, 46, -41, 27],
            [25, 49, -45, 24],
          ],
          20,
        ),
        ink,
      )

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
          [21, 40, -37, 21],
          [27, 51, -46, 22],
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
      band(0xb87b62, [
        [125, 62],
        [249, 78],
        [388, 89],
        [566, 103],
        [722, 104],
      ])
      band(ink, [
        [-14, 55],
        [0, 60],
        [24, 61],
        [34, 56],
      ])
      band(0x192f39, [
        [58, 59],
        [65, 66],
        [115, 69],
        [123, 64],
      ])
      band(0x101d29, [
        [73, 67],
        [86, 68],
        [104, 69],
        [112, 68],
      ])
      box(0x3e8899, 1, 69, 91, 29, 4, 8, 1, 0, 0.38)
      for (const z of [63, 117])
        band(0x4297a6, [
          [z - 4, 66],
          [z, 70],
          [z + 5, 69],
        ])
      band(navy, [
        [459, 102],
        [469, 106],
        [643, 112],
      ])
    })
    buildPart(sleeve, accent, ({ piece }) => {
      for (const z of [61, 115]) piece(new T.TorusGeometry(z === 61 ? 65 : 69, 3, 6, 24), 0xbbfcff, 0, 0, z)
    })

    const direction = new T.Vector3(),
      rotation = new T.Quaternion()
    return {
      wrist,
      pose(spread, time, indexTap, wristAngle, roll, tucked = 0) {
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
  const compact = branch(parent, 'Solstice')
  const trim = new T.MeshPhongMaterial({ vertexColors: true, shininess: 54, specular: 0xe8c384 })
  const crystal = new T.MeshBasicMaterial({ vertexColors: true })
  makeArc(compact, buildPart, trim, crystal)
  const pair = [buildTide(buildPart), buildTide(buildPart)]
  const storm = buildStorm(buildPart)
  const sky = branch(parent, 'free pose')
  sky.add(storm.node, ...pair.map((p) => p.node))
  const externals = [branch(parent, 'side import'), branch(sky, 'melee import')]
  const home = new T.Vector3()
  const inverse = new T.Quaternion(),
    world = new T.Vector3()
  const handOrientation = new T.Quaternion(),
    rotation = new T.Euler()
  function update(time, m, examine, roll, reach, seat, phase, ivory) {
    const {
      slot = 1,
      ability = 0,
      ads = 0,
      swap = 0,
      recoil = 0,
      moving = 0,
      swayX = 0,
      swing = 0,
      heavy = false,
    } = m
    const blades = m.storm > 0.02 && !!m.blades
    const dual = slot === 3 && !blades
    const [pistol, melee] = externals
    compact.visible = slot === 2 && !blades && !pistol.children.length
    pistol.visible = slot === 2 && !blades
    melee.visible = dual
    sky.visible = dual || blades
    sky.quaternion.copy(parent.quaternion).invert()
    sky.position.copy(parent.position).multiplyScalar(-1000).applyQuaternion(sky.quaternion)
    if (sky.visible) {
      storm.update(time, m)
      const arms = [support, lead]
      for (let i = 0; i < 2; i++) {
        const sign = i ? 1 : -1
        const hand = arms[i]
        const tool = pair[i]
        const hit = dual && (heavy || swing * sign > 0) ? Math.abs(swing) : 0
        const toss = blades && (m.volleyAll || sign === m.volleySide) ? m.volley : 0
        const up = blades ? m.storm : examine
        const rise = ability * (i ? -0.2 : 1)
        const x = sign * (386 + 14 * moving * sin(phase) - (blades ? 67 : 64) * up - 260 * hit - 130 * toss)
        const y =
          -239 +
          8 * sin(time * 3 + sign) +
          10 * moving * cos(phase) +
          (blades ? -15 : 85) * up +
          145 * hit +
          103 * toss -
          430 * swap +
          84 * rise
        const z = -694 - 78 * up - 125 * hit - 165 * toss
        tool.node.visible = dual && !melee.children.length
        tool.node.position.set(x, y, z)
        tool.node.rotation.set(
          0.045 + 0.25 * hit + 0.48 * examine,
          sign * (0.47 + hit * 0.69 - 0.1 * examine),
          sign * (-0.42 + 0.28 * roll - 1.22 * hit + examine * 2 * PI),
          'YXZ',
        )
        if (dual) tool.hang(time, hit, swayX)
        if (i) {
          melee.position.copy(tool.node.position)
          melee.rotation.copy(tool.node.rotation)
        }
        const pose = hand.wrist
        // Drive both palms from a local contact point, keeping the grip fixed
        // while the free blade rotates about its own long axis.
        pose.scale.setScalar(0.88)
        rotation.set(
          blades ? -0.03 : 0.07 + 0.19 * examine,
          sign * (blades ? 0.27 : 0.48 + 0.58 * hit - 0.1 * examine),
          sign * (blades ? 0.47 : -0.14 - 0.2 * hit),
          'YXZ',
        )
        handOrientation.setFromEuler(rotation)
        if (blades) home.set(x + sign * 64, y - 17, z + 42)
        else {
          home
            .set(sign * 93, -53, 72)
            .multiplyScalar(0.88)
            .applyQuaternion(handOrientation)
          home.add(tool.node.position)
        }
        pose.position.copy(home).addScaledVector(parent.position, -1000).applyQuaternion(sky.quaternion)
        pose.quaternion.copy(handOrientation).premultiply(sky.quaternion)
        hand.pose(blades ? 0.71 - toss * 0.35 : 0.02, time, hit, up * 0.21, 0.05 * roll)
      }
      signal.visible = ability > 0.2
      signal.scale.setScalar(ability)
      core.rotation.y = time * 4.8
      return
    }
    signal.visible = false
    lead.wrist.scale.setScalar(1)
    support.wrist.scale.setScalar(1)
    lead.wrist.position.set(94, -194, -24)
    lead.wrist.rotation.set(PI / 2, 0.03 * recoil + 0.02 * examine, 0.02 * roll)
    lead.pose(0.1 * swap, time, recoil, examine, 0.09 * recoil + 0.08 * roll)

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
  update.setCustom = (role, model) => {
    const socket = externals[role === 'side' ? 0 : 1]
    socket.clear()
    if (model) socket.add(model)
  }
  update.getKit = () => [externals[0].children[0] || compact, externals[1].children[0] || pair[1].node]
  return update
}

function makeArc(node, buildPart, paint, light) {
  const shadow = 0x20172f,
    navy = 0x382964,
    ink = 0x1d1438,
    slate = 0x7754af,
    edge = brass
  // Chamfered enamel plates surrounding a suspended amethyst.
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
    box(pearl, 0, 49, -61, 78, 48, 174, 6)
    for (const s of [-1, 1]) {
      panel(
        brass,
        64 * s,
        9,
        [
          [-353, 46],
          [-135, 67],
          [-55, 52],
          [-144, 49],
          [-320, 28],
        ],
        3,
      )
      panel(
        pearl,
        68 * s,
        7,
        [
          [-248, -28],
          [-166, 18],
          [-126, 15],
          [-162, -11],
          [-223, -29],
        ],
        2,
      )
      panel(
        brass,
        66 * s,
        8,
        [
          [-66, -29],
          [-7, 34],
          [101, 23],
          [93, -21],
          [55, 6],
          [-9, 9],
        ],
        2,
      )
      box(brass, 45 * s, 75, 10, 21, 13, 96, 3)
      box(0xf1e8e4, 44 * s, 65, -28, 14, 18, 85, 2)
      piece(new T.OctahedronGeometry(1).scale(9, 24, 24), 0xb093ff, 82 * s, -3, -70)
    }
    box(brass, 0, 42, 103, 108, 34, 53, 4)
    box(ink, 0, 42, 130, 72, 25, 16, 4)
    for (const s of [-1, 1]) {
      panel(
        pearl,
        56 * s,
        14,
        [
          [-43, 48],
          [92, 47],
          [116, 25],
          [91, 9],
          [44, 9],
        ],
        3,
      )
      panel(
        brass,
        s * 65,
        9,
        [
          [-71, 1],
          [-20, 27],
          [82, -12],
          [77, -28],
        ],
        3,
      )
      panel(
        0x1c1330,
        s * 61,
        7,
        [
          [48, 0],
          [87, -16],
          [98, -47],
          [63, -32],
        ],
        2,
      )
    }
    box(pearl, 0, -17, 128, 99, 39, 25, 8)
    box(brass, 0, -6, 141, 79, 6, 5, 2)
    box(0x584182, 0, -20, 143, 53, 10, 6, 2)
    piece(new T.OctahedronGeometry(1).scale(22, 16, 94), 0x8544ea, 0, 75, -56)
    box(pearl, 0, 27, 94, 107, 63, 75, 13)
    box(ink, 0, 28, 127, 81, 43, 23, 7)
    disc(ink, 0, 0, -363, 46, 60, 20)
    piece(new T.TorusGeometry(48, 10, 7, 18), edge, 0, 0, -389)
  })
  buildPart(node, light, ({ box, piece, disc }) => {
    for (const s of [-1, 1]) {
      disc(0xe6c7ff, s * 91, -3, -70, 17, 4, 8, true)
      box(0xc295ff, s * 49, 74, 71, 7, 9, 4, 1)
      box(0xc295ff, s * 57, 34, -36, 4, 7, 126, 1)
    }
    piece(new T.TorusGeometry(43, 4, 5, 22), 0xc295ff, 0, 0, -393)
    piece(new T.OctahedronGeometry(1).scale(21, 15, 7), 0xaa77ff, 0, 31, 147)
    piece(new T.OctahedronGeometry(1).scale(8, 8, 5), 0xf6dfff, 0, 31, 152)
    box(0xe1ceff, 0, 90, -60, 4, 3, 75)
  })
}
