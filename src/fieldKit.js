import { createGrips, createTriggerPalm } from './grips.js'
import { buildTide, buildStorm } from './tides.js'
import * as T from 'three'

const { PI, sin, cos } = Math
const ink = 0x0d121a,
  shadow = 0x101d26,
  navy = 0x23373f,
  slate = 0x3b525d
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
      palm,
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
  const closedPalm = createTriggerPalm(lead.wrist, buildPart, sweep, fabric)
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
  const grips = createGrips(sky, pair, buildPart, sweep, fabric)
  const home = new T.Vector3()
  const inverse = new T.Quaternion(),
    world = new T.Vector3()
  const handOrientation = new T.Quaternion(),
    rotation = new T.Euler()
  function update(time, m, examine, roll, reach, seat, phase, ivory) {
    const { slot = 1, ability = 0, ads = 0, swap = 0, recoil = 0, moving = 0, swayX = 0 } = m
    const blades = m.storm > 0.02 && !!m.blades
    const dual = slot === 3 && !blades
    const [pistol, melee] = externals
    compact.visible = slot === 2 && !blades && !pistol.children.length
    pistol.visible = slot === 2 && !blades
    melee.visible = dual
    sky.visible = dual || blades
    sky.quaternion.copy(parent.quaternion).invert()
    sky.position.copy(parent.position).multiplyScalar(-1000).applyQuaternion(sky.quaternion)
    lead.palm.visible = !!blades
    closedPalm.visible = !dual && !blades
    grips.group.visible = dual
    support.wrist.visible = lead.wrist.visible = !dual
    for (const item of pair) item.node.visible = false
    if (dual) {
      storm.node.visible = false
      grips.update(time, m, examine, roll, phase, melee)
      return
    }
    if (blades) {
      storm.update(time, m)
      const arms = [support, lead]
      for (let i = 0; i < 2; i++) {
        const sign = i ? 1 : -1
        const hand = arms[i]
        const toss = m.volleyAll || sign === m.volleySide ? m.volley || 0 : 0
        const rise = ability * (i ? -0.2 : 1)
        const x = sign * (386 + 14 * moving * sin(phase) - 67 * m.storm - 130 * toss)
        const y =
          -239 +
          8 * sin(time * 3 + sign) +
          10 * moving * cos(phase) -
          15 * m.storm +
          103 * toss -
          430 * swap +
          84 * rise
        const z = -694 - 78 * m.storm - 165 * toss
        const pose = hand.wrist
        pose.scale.setScalar(0.88)
        rotation.set(-0.03, sign * 0.27, sign * 0.47, 'YXZ')
        handOrientation.setFromEuler(rotation)
        home.set(x + sign * 64, y - 17, z + 42)
        pose.position.copy(home).addScaledVector(parent.position, -1000).applyQuaternion(sky.quaternion)
        pose.quaternion.copy(handOrientation).premultiply(sky.quaternion)
        hand.pose(0.71 - toss * 0.35, time, 0, m.storm * 0.21, 0.05 * roll)
      }
      signal.visible = ability > 0.2
      signal.scale.setScalar(ability)
      core.rotation.y = time * 4.8
      return
    }
    signal.visible = false
    lead.wrist.scale.setScalar(1)
    support.wrist.scale.setScalar(1)
    lead.wrist.position.set(58, -205, 144)
    lead.wrist.rotation.set(0, 0.03 * recoil + 0.02 * examine, 0.02 * roll)
    lead.pose(0.1 * swap, time, recoil, examine, 0.09 * recoil + 0.08 * roll)

    const tuck = ivory && slot === 1 ? ads : 0
    const hand = support.wrist
    const free = slot === 1 ? 0 : slot === 2 ? 0.025 * examine : 1
    hand.position.set(slot === 2 ? -87 : -108, slot === 2 ? -204 : -147, slot === 2 ? 100 : -342)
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
      (slot === 1 ? 1 : 0.7) * (1 - ability) * (1 - ads) * (1 - examine) * (1 - reach),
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

// The polished trim reflects a small virtual studio. Matcap coordinates follow
// the view direction, so the bands roll over the facets during inspection.
function solsticeGold() {
  const size = 128
  const colors = new Uint8Array(size * size * 4)
  const strip = (x) => Math.exp(-x * x)
  const base = new T.Color(0x4b2619),
    body = new T.Color(0xffca4a),
    white = new T.Color(0xffffe4)
  const tone = new T.Color()
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const x = (2 * (i + 0.5)) / size - 1,
        y = (2 * (j + 0.5)) / size - 1
      const sweep = y - 0.32 * x + 0.14 * x * x
      const rim = Math.min(1, x * x + y * y)
      const luster =
        0.45 +
        0.28 * y +
        0.47 * strip((sweep - 0.49) / 0.28) -
        0.37 * strip((sweep + 0.14) / 0.15) +
        0.18 * strip((sweep + 0.48) / 0.07)
      const glint =
        0.86 * strip((x + 0.46 + 0.22 * y) / 0.091) +
        0.63 * strip((sweep - 0.65) / 0.07) +
        0.46 * strip((x - 0.59 - 0.28 * y) / 0.24) +
        0.46 * strip((rim - 0.95) / 0.075) +
        0.5 * strip((y - 0.88 + 0.21 * x) / 0.047)
      tone
        .copy(base)
        .lerp(body, Math.max(0, Math.min(1, luster)))
        .lerp(white, Math.min(1, glint))
        .convertLinearToSRGB()
      colors.set([tone.r * 255, tone.g * 255, tone.b * 255, 255], (j * size + i) * 4)
    }
  const matcap = new T.DataTexture(colors, size, size)
  matcap.colorSpace = T.SRGBColorSpace
  matcap.minFilter = matcap.magFilter = T.LinearFilter
  matcap.needsUpdate = true
  return new T.MeshMatcapMaterial({ matcap, vertexColors: true })
}

// A layered enamel shell with a cut-gem spine. All three finishes are batched
// separately. The tail is a stack of nested bezels on a sloping mounting face.
function makeArc(node, buildPart, paint, light) {
  const carbon = 0x191727,
    violet = 0x39295c,
    violetSteel = 0x595066,
    deep = 0x100d22
  const white = 0xf4f1ea,
    glaze = 0xbab6ce
  const bright = 0xfff8eb,
    gild = 0xffedcb,
    antique = 0xbd894b
  paint.specular.setHex(0x8c81ae)
  paint.shininess = 76
  paint.color.setScalar(1.17)
  // The local z offset increases as the end cap folds down toward the glove.
  function tail(piece, tint, points, z, depth, bevel = 1) {
    const shape = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)))
    const geo = new T.ExtrudeGeometry(shape, {
      depth,
      bevelSegments: 1,
      bevelThickness: bevel,
      bevelSize: bevel,
    })
    geo.applyMatrix4(new T.Matrix4().makeShear(0, 0, 0, -0.28, 0, 0))
    piece(geo, tint, 0, 0, z)
  }
  const shield = [
    [-42, 34],
    [-27, 43],
    [27, 43],
    [42, 34],
    [48, -28],
    [32, -48],
    [16, -56],
    [-16, -56],
    [-32, -48],
    [-48, -28],
  ]
  const inlay = [
    [-26, 30],
    [26, 30],
    [25, 4],
    [12, -30],
    [0, -41],
    [-12, -30],
    [-25, 4],
  ]
  const gem = [
    [-11, 18],
    [0, 23],
    [11, 18],
    [13, 6],
    [0, -24],
    [-13, 6],
  ]
  const scale = (loop, f) => loop.map(([x, y]) => [x * f, y * f])
  buildPart(node, paint, ({ piece, panel, box, disc }) => {
    // Swept lower keel, undercut beneath the porcelain casing.
    panel(
      carbon,
      0,
      68,
      [
        [-341, -18],
        [-297, 35],
        [-187, 49],
        [-87, 28],
        [66, 36],
        [92, -31],
        [65, -62],
        [11, -64],
        [-41, -55],
        [-183, -61],
        [-283, -52],
      ],
      7,
    )
    panel(
      violet,
      0,
      76,
      [
        [-338, -25],
        [-331, 24],
        [-91, 28],
        [61, 16],
        [100, -33],
        [58, -57],
        [-35, -48],
        [-137, -48],
        [-180, -60],
        [-286, -47],
      ],
      4,
    )
    panel(
      carbon,
      0,
      71,
      [
        [-18, -47],
        [75, -26],
        [92, -49],
        [111, -216],
        [86, -232],
        [24, -221],
        [7, -176],
        [14, -99],
      ],
      10,
    )
    panel(
      violetSteel,
      0,
      76,
      [
        [10, -204],
        [108, -209],
        [119, -227],
        [107, -239],
        [20, -235],
      ],
      4,
    )
    panel(
      deep,
      0,
      55,
      [
        [-175, -60],
        [-163, -91],
        [-133, -112],
        [9, -115],
        [10, -102],
        [-123, -99],
        [-147, -83],
        [-150, -55],
      ],
      3,
    )
    // Split top reveals a short, violet luminous seam.
    box(carbon, 0, 41, -110, 73, 24, 232, 7)
    box(violetSteel, 0, 48, -78, 48, 17, 124, 7)
    panel(
      white,
      0,
      75,
      [
        [-342, 15],
        [-333, 45],
        [-161, 48],
        [-157, 36],
        [-57, 36],
        [-47, 48],
        [39, 48],
        [65, 31],
        [-112, -12],
        [-331, -5],
      ],
      4,
    )
    panel(
      deep,
      0,
      58,
      [
        [-335, 43],
        [-157, 46],
        [-146, 51],
        [-152, 55],
        [-337, 53],
      ],
      2,
    )
    box(violet, 0, 53, -86, 28, 13, 119, 5)
    // Dark outer collar and inset, with an unbroken back surface under the jewel.
    tail(piece, carbon, shield, 68, 17, 3)
    tail(piece, violetSteel, scale(shield, 0.93), 86, 3, 1.2)
    tail(piece, deep, scale(shield, 0.87), 89, 2)
    tail(piece, violet, inlay, 92, 2)
    tail(piece, deep, scale(inlay, 0.83), 95, 2)
    tail(piece, violetSteel, scale(gem, 1.23), 98, 2)
    tail(piece, 0x4b318e, gem, 101, 2)
    disc(deep, 0, 5, -334, 34, 34, 12)
    disc(violetSteel, 0, 5, -352, 25, 4, 12)
    disc(deep, 0, 5, -355, 18, 3, 12)
    for (const s of [-1, 1]) {
      panel(
        carbon,
        43 * s,
        5,
        [
          [-337, -23],
          [-327, 16],
          [-164, 22],
          [53, 36],
          [74, 31],
          [90, -32],
          [58, -49],
          [-12, -37],
          [-140, -45],
          [-273, -45],
        ],
        2,
      )
      panel(
        glaze,
        44 * s,
        7,
        [
          [-339, 1],
          [-332, 37],
          [-302, 47],
          [-112, 44],
          [54, 41],
          [26, 23],
          [-125, -13],
          [-301, -6],
        ],
        2,
      )
      panel(
        white,
        46 * s,
        8,
        [
          [-334, 9],
          [-318, 40],
          [-186, 46],
          [-147, 38],
          [-43, 43],
          [45, 40],
          [-16, 18],
          [-117, -4],
          [-152, -7],
          [-261, 2],
          [-286, 13],
        ],
        3,
      )
      panel(
        0xfffdf7,
        s * 53,
        1,
        [
          [-297, 38],
          [-267, 41],
          [-193, 41],
          [-263, 39],
        ],
        0.3,
      )
      panel(
        glaze,
        51 * s,
        2,
        [
          [-282, 12],
          [-258, 1],
          [-168, -6],
          [-223, 4],
        ],
        0.5,
      )
      panel(
        violet,
        48 * s,
        4,
        [
          [-320, -12],
          [-268, -22],
          [-226, -40],
          [-288, -32],
          [-323, -21],
        ],
        1,
      )
      panel(
        violetSteel,
        49 * s,
        4,
        [
          [-91, -21],
          [32, 8],
          [59, 11],
          [78, -24],
          [45, -35],
          [6, -23],
          [-47, -35],
        ],
        1,
      )
      panel(
        deep,
        52 * s,
        4,
        [
          [-81, -21],
          [44, 6],
          [68, -20],
          [41, -30],
          [3, -19],
          [-45, -31],
        ],
        1,
      )
      panel(
        0x6542a8,
        55 * s,
        3,
        [
          [-65, -21],
          [26, 1],
          [42, -8],
          [10, -12],
        ],
        1,
      )
      panel(
        0x301d5d,
        55 * s,
        3,
        [
          [30, -12],
          [46, -8],
          [61, -20],
          [43, -26],
        ],
        1,
      )
      panel(
        violet,
        42 * s,
        5,
        [
          [3, -65],
          [60, -52],
          [82, -84],
          [95, -196],
          [37, -210],
          [22, -159],
        ],
        2,
      )
      panel(
        deep,
        45 * s,
        3,
        [
          [27, -94],
          [46, -73],
          [68, -99],
          [85, -180],
          [43, -195],
        ],
        1,
      )
      for (let i = 0; i < 4; i++)
        panel(
          violetSteel,
          47 * s,
          2,
          [
            [40 + i * 5, -127 - i * 17],
            [49 + i * 5, -117 - i * 17],
            [67 + i * 5, -114 - i * 17],
            [51 + i * 5, -128 - i * 17],
          ],
          0.5,
        )
      panel(
        carbon,
        30 * s,
        19,
        [
          [8, 45],
          [39, 63],
          [74, 66],
          [79, 42],
        ],
        2,
      )
      panel(
        violet,
        23 * s,
        9,
        [
          [-165, 49],
          [-146, 53],
          [-103, 55],
          [-122, 49],
        ],
        1,
      )
    }
  })
  const trim = buildPart(node, solsticeGold(), ({ piece, box, disc, panel }) => {
    panel(
      gild,
      0,
      62,
      [
        [-341, 44],
        [-318, 55],
        [-203, 58],
        [-150, 58],
        [-137, 53],
        [-156, 47],
        [-329, 41],
      ],
      3,
    )
    panel(
      gild,
      0,
      68,
      [
        [-42, 47],
        [-27, 56],
        [57, 59],
        [74, 54],
        [64, 40],
      ],
      3,
    )
    panel(
      bright,
      0,
      10,
      [
        [-313, 55],
        [-281, 70],
        [-270, 68],
        [-267, 55],
      ],
      1.5,
    )
    box(bright, 0, 61, -212, 6, 2, 103, 1)
    tail(piece, antique, scale(inlay, 1.12), 91, 2)
    tail(piece, bright, scale(gem, 1.13), 99, 2)
    tail(
      piece,
      gild,
      [
        [-44, 38],
        [-17, 46],
        [17, 46],
        [44, 38],
        [39, 34],
        [0, 38],
        [-39, 34],
      ],
      88,
      5,
      1.3,
    )
    for (const s of [-1, 1]) {
      panel(
        bright,
        22 * s,
        3,
        [
          [-315, 52],
          [-302, 59],
          [-196, 60],
          [-185, 54],
        ],
        1,
      )
      panel(
        bright,
        40 * s,
        10,
        [
          [-339, 41],
          [-306, 53],
          [-161, 55],
          [-135, 46],
          [-167, 36],
          [-215, 37],
          [-197, 42],
        ],
        1.5,
      )
      panel(
        gild,
        41 * s,
        9,
        [
          [-44, 46],
          [-20, 54],
          [42, 60],
          [57, 66],
          [75, 64],
          [77, 40],
          [54, 29],
          [59, 43],
        ],
        2,
      )
      panel(
        gild,
        21 * s,
        5,
        [
          [7, 57],
          [42, 63],
          [61, 63],
          [55, 57],
          [18, 54],
        ],
        1,
      )
      panel(
        bright,
        50 * s,
        5,
        [
          [-337, 2],
          [-249, -2],
          [-146, -10],
          [-115, -8],
          [31, 29],
          [59, 50],
          [54, 25],
          [6, 12],
          [-128, -19],
          [-291, -9],
          [-337, -4],
        ],
        1,
      )
      panel(
        bright,
        52 * s,
        2,
        [
          [-337, 2],
          [-186, -8],
          [-120, -13],
          [-314, -2],
        ],
        0.5,
      )
      panel(
        antique,
        49 * s,
        4,
        [
          [-326, -9],
          [-132, -19],
          [-78, -13],
          [-132, -23],
          [-283, -17],
        ],
        0.7,
      )
      panel(
        gild,
        52 * s,
        5,
        [
          [-119, -27],
          [-93, -27],
          [-27, -41],
          [-3, -40],
          [4, -52],
          [-37, -50],
          [-82, -42],
        ],
        1,
      )
      panel(
        bright,
        48 * s,
        4,
        [
          [12, -51],
          [42, -45],
          [66, -57],
          [72, -83],
          [53, -65],
          [22, -62],
        ],
        1,
      )
      panel(
        gild,
        46 * s,
        4,
        [
          [18, -77],
          [26, -80],
          [46, -201],
          [41, -213],
        ],
        1,
      )
      panel(
        bright,
        43 * s,
        7,
        [
          [17, -211],
          [110, -215],
          [115, -223],
          [17, -219],
        ],
        1,
      )
      disc(antique, 52 * s, -28, -192, 9, 6, 8, true)
      disc(bright, 56 * s, -28, -192, 5, 3, 6, true)
      tail(
        piece,
        bright,
        [
          [s * 38, 31],
          [s * 37, -8],
          [s * 26, -28],
          [s * 31, 2],
        ],
        92,
        3,
        0.7,
      )
      tail(
        piece,
        gild,
        [
          [s * 28, -19],
          [s * 22, -43],
          [0, -53],
          [s * 14, -39],
        ],
        92,
        4,
        1,
      )
    }
  })
  // A long reflection across the enamel lip breaks into short strokes at each bevel.
  const { position, color } = trim.geometry.attributes
  for (let i = 0; i < position.count; i++) {
    const z = position.getZ(i),
      y = position.getY(i),
      x = position.getX(i)
    const angle = 0.041 * z + 0.028 * y + 0.024 * x
    const reflection = 0.79 + 0.19 * cos(angle) + 0.34 * Math.pow(0.5 + 0.5 * sin(angle * 2.3), 3)
    color.setXYZ(i, color.getX(i) * reflection, color.getY(i) * reflection, color.getZ(i) * reflection)
  }
  buildPart(node, light, ({ piece, box, panel }) => {
    box(0x9563ed, 0, 59, -93, 19, 5, 92, 2)
    box(0xe3d5ff, 0, 62, -88, 4, 2, 77, 1)
    box(0xf8eeff, 0, 64, -268, 5, 11, 4, 1)
    for (const s of [-1, 1]) {
      panel(0xd3bdff, s * 57, 2, [
        [-60, -21],
        [22, -1],
        [32, -7],
        [7, -10],
      ])
      panel(0xfff7ff, s * 58, 1, [
        [-21, -14],
        [20, -2],
        [17, -6],
      ])
      panel(0x9a86ff, s * 57, 2, [
        [34, -12],
        [46, -10],
        [54, -20],
      ])
      tail(
        piece,
        0xb192ff,
        [
          [s * 24, 56],
          [s * 38, 59],
          [s * 31, 49],
          [s * 19, 47],
        ],
        88,
        6,
        0.5,
      )
      tail(
        piece,
        0xfcf4ff,
        [
          [s * 25, 55],
          [s * 35, 56],
          [s * 28, 50],
          [s * 22, 49],
        ],
        95,
        1,
        0.4,
      )
    }
    // A brilliant cut rather than a glowing sprite. The faces share a raised apex.
    const cuts = [0xe7dbff, 0x9366ee, 0x5933c7, 0xba90ff, 0x754bf3, 0xdab1ff]
    gem.forEach(([x, y], i) => {
      const [a, b] = gem[(i + 1) % gem.length]
      const geo = new T.BufferGeometry()
      geo.setAttribute(
        'position',
        new T.Float32BufferAttribute([0, 4, 113, a, b, 104 - 0.28 * b, x, y, 104 - 0.28 * y], 3),
      )
      geo.computeVertexNormals()
      piece(geo, cuts[i])
    })
  })
}
