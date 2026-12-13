import { gloveMaterials, tailoredCuff } from './handSurface.js'
import { fingertip } from './fingers.js'
import { createJewelPose } from './jewelMotion.js'
import { applyEquip } from './equipMotion.js'
import { createGrips, createTriggerPalm } from './grips.js'
import { buildTide } from './tides.js'
import { createSkyKit, skyHands, windWake } from './skyKit.js'
import { solsticeShell } from './solsticeShell.js'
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

export function createFieldKit(parent, buildPart, sweep, paint, grove) {
  const materials = gloveMaterials()
  const { fabric, flesh, leather } = materials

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
    buildPart(palm, leather, ({ box, panel, piece }) => {
      panel(
        0x496778,
        -47,
        4,
        [
          [-68, 37],
          [-55, 56],
          [-22, 54],
          [1, 35],
          [-3, 15],
          [-32, 17],
          [-59, 21],
        ],
        1,
      )
      panel(
        0x192b39,
        -49,
        3,
        [
          [-64, 37],
          [-52, 52],
          [-21, 50],
          [-2, 34],
          [-5, 20],
          [-35, 20],
          [-55, 25],
        ],
        1,
      )
      panel(0x6fc8ca, -51, 1, [
        [-67, 36],
        [-54, 54],
        [-30, 52],
        [-51, 49],
      ])
      for (let i = 0; i < 6; i++) box(0x7e9bab, -51, 22 + i * 0.27, -10 - i * 6, 1, 1.4, 3.3, 0.4)
      for (let n = 0; n < 3; n++)
        piece(
          sweep(
            [
              [-23 + n * 8, 49, -75, 2],
              [-22 + n * 8, 60, -62, 4],
              [-23 + n * 8, 62, -43, 3],
              [-20 + n * 8, 54, -22, 1],
            ],
            9,
          ),
          0x3c5264,
        )
    })
    buildPart(palm, paint, ({ box, panel }) => {
      panel(
        0xcad9dc,
        -52,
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
    })
    buildPart(thumb, flesh, ({ piece }) => {
      fingertip(
        piece,
        [
          [21, 40, -37, 21],
          [26, 49, -46, 22],
          [32, 59, -56, 22],
          [35, 63, -64, 21],
          [38, 66, -75, 20.2],
          [39, 67, -84, 19],
          [39, 66, -92, 15],
          [38, 65, -99, 9],
          [38, 64, -102, 0.8],
        ],
        [-1, 0, 0],
        { thumb: true, grip: 0.45 },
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
        box(0x638692, 13, -20, 0, 4, 2, 18, 1, 0, 0, 0.08)
      })
      buildPart(joint, flesh, ({ piece }) => {
        fingertip(
          piece,
          [
            [38, 1, 0, 16],
            [47, 3, 0, 17],
            [54, 6, 0, 16],
            [62, 10, 0, 15],
            [69, 14, 0, 14.3],
            [76, 19, 0, 13.5],
            [81, 24, 0, 11],
            [86, 27, 0, 6],
            [87, 28, 0, 0.86],
          ],
          [0, 0, 1],
          { grip: 0.51 },
        )
      })
      digits.push({ knuckle, joint })
    }
    tailoredCuff(sleeve, buildPart, sweep, materials, 1.18)

    const direction = new T.Vector3(),
      rotation = new T.Quaternion()
    return {
      wrist,
      sleeve,
      palm,
      pose(spread, time, indexTap, wristAngle, roll, tucked = 0) {
        thumb.rotation.x = 0.23 * spread + 0.02 * sin(time * 3) - 0.12 * indexTap + 0.046 * roll
        thumb.rotation.z = -0.47 * spread + 0.085 * spread * (1 - spread)
        thumb.rotation.y = 0.07 * spread + 0.027 * wristAngle
        for (let i = 0; i < 4; i++) {
          const { knuckle, joint } = digits[i]
          // The index leads when opening, the little finger when closing.
          // At both endpoints all four digits return to the authored pose.
          const open = spread + (1.5 - i) * 0.49 * spread * (1 - spread)
          knuckle.rotation.z =
            0.19 +
            0.015 * i +
            0.083 * open * (1 - open) -
            open * (0.29 - i * 0.035) +
            0.06 * (i === 0 ? indexTap : 0)
          knuckle.rotation.y = (1.5 - i) * 0.23 * open
          joint.rotation.z =
            (0.95 + 0.07 * i) * (1 - 0.96 * open) +
            0.255 * (1 - open) * open +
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
  const closedPalm = createTriggerPalm(lead.wrist, buildPart, sweep, materials)
  const leftWind = windWake(support.sleeve, -1)
  const rightWind = windWake(lead.sleeve, 1)
  const compact = branch(parent, 'Solstice')
  const trim = new T.MeshPhongMaterial({ vertexColors: true, shininess: 54, specular: 0xe8c384 })
  const crystal = new T.MeshBasicMaterial({ vertexColors: true })
  makeArc(compact, buildPart, trim, crystal)
  const pair = [buildTide(buildPart), buildTide(buildPart)]
  const sky = branch(parent, 'free pose')
  sky.add(...pair.map((p) => p.node))
  const skyPose = createSkyKit(sky, buildPart, sweep, fabric)
  const externals = [branch(parent, 'side import'), branch(sky, 'melee import')]
  const grips = createGrips(sky, pair, buildPart, sweep, materials)
  const gripWinds = grips.group
    .getObjectsByProperty('name', 'Bound cuff')
    .map((cuff, i) => windWake(cuff, i ? 1 : -1))
  const inverse = new T.Quaternion(),
    world = new T.Vector3()
  const poseJewel = createJewelPose(grove, compact, buildPart)
  const supportPose = new Float64Array(7)
  const cradle = new T.Quaternion(),
    handOrientation = new T.Quaternion(),
    rotation = new T.Euler()
  function update(time, m, examine, roll, reach, seat, phase, ivory) {
    const { slot = 1, ads = 0, swap = 0, recoil = 0, moving = 0, swayX = 0 } = m
    const blades = skyHands(m)
    const ability = m.castKind ? 0 : m.ability || 0
    const dual = slot === 3 && !blades
    const [pistol, melee] = externals
    compact.visible = slot === 2 && !blades && !pistol.children.length
    pistol.visible = slot === 2 && !blades
    melee.visible = dual
    sky.visible = dual || blades
    sky.quaternion.copy(parent.quaternion).invert()
    sky.position.copy(parent.position).multiplyScalar(-1000).applyQuaternion(sky.quaternion)
    lead.palm.visible = false
    closedPalm.visible = !dual && !blades
    grips.group.visible = dual
    support.wrist.visible = lead.wrist.visible = !dual && !blades
    for (const item of pair) item.node.visible = false
    skyPose(time, m, phase)
    if (blades || dual) poseJewel.reset()
    if (blades) return
    // The preparation gesture never interrupts normal input. A swirl climbs
    // the wrists, then moves back down the cuffs during a sustained glide.
    const charge = m.castKind === 'prime' ? sin(PI * (m.castProgress || 0)) : 0
    const wind = Math.max(charge, (m.glide || 0) * 0.62, 0.19 * (m.primed || 0))
    if (dual) {
      for (const swirl of gripWinds) swirl(time, wind)
      return grips.update(time, m, examine, roll, phase, melee)
    }
    leftWind(time, wind)
    rightWind(time, wind)
    lead.wrist.scale.setScalar(1)
    support.wrist.scale.setScalar(1)
    lead.wrist.position.set(58, -205, 144)
    lead.wrist.rotation.set(0, 0.03 * recoil + 0.02 * examine, 0.02 * roll)
    closedPalm.flex(recoil, examine, seat, time, compact.visible && !m.reload ? m.inspect : 0)
    lead.pose(0.1 * swap, time, recoil, examine, 0.09 * recoil + 0.08 * roll)

    const tuck = ivory && slot === 1 ? ads : 0
    const hand = support.wrist
    const scan = m.inspect || 0
    const free =
      slot === 2 ? T.MathUtils.smoothstep(scan, 0, 0.12) * (1 - T.MathUtils.smoothstep(scan, 0.865, 1)) : 0
    hand.position.set(slot === 2 ? -87 : -108, slot === 2 ? -204 : -147, slot === 2 ? 100 : -342)
    const turn = sin(PI * T.MathUtils.smoothstep(scan, 0.4, 0.61))
    hand.position.z -= 54 * examine - 31 * turn
    hand.rotation.set(-0.06 * examine, 0.08 * turn, 0.19 * tuck + 0.08 * turn)
    const extension = applyEquip(hand, m, true, supportPose)
    const opening = poseJewel(hand, m)
    // The timber rolls in the open support palm. Counter-rotate both the
    // wrist and the offset around the same contact axis. Keeping the
    // wrist fixed to the prop puts the sleeve through it mid-turn.
    if (slot === 1 && scan && !m.reload) {
      const reverse = T.MathUtils.smoothstep(scan, 0.477, 0.57) *
        (1 - T.MathUtils.smoothstep(scan, 0.798, 0.895))
      cradle.setFromAxisAngle(forward, -1.87 * reverse)
      hand.position.z -= 62 * reverse
      hand.position.applyQuaternion(cradle)
      hand.quaternion.premultiply(cradle)
    }
    const blend = Math.max(ability, free)
    if (blend > 0) {
      // Pin the lifted hand to camera space while the other arm dips.
      inverse.copy(parent.quaternion).invert()
      world.set(
        -351 + 68 * ability + moving * 25 * sin(phase),
        -327 + 167 * ability + moving * 20 * cos(phase) - 340 * swap - 333 * free,
        -654 - 27 * ability,
      )
      world.addScaledVector(parent.position, -1000).applyQuaternion(inverse)
      hand.position.lerp(world, blend)
      rotation.set(-0.15 + 0.22 * ability, -0.22 + 0.07 * swayX, -0.22 + 0.23 * ability, 'YXZ')
      handOrientation.setFromEuler(rotation).premultiply(inverse)
      hand.quaternion.slerp(handOrientation, blend)
    }
    const spread = Math.min(1, extension + opening + 0.08 * turn + 0.41 * free + ability)
    // Move the elbow out to the side as the glove reaches up, then
    // tuck it under the resting pose again before the last settling beat.
    const lift =
      slot === 1 && Number.isFinite(m.equipAge)
        ? T.MathUtils.smoothstep(m.equipAge, 0.08, 0.31) *
          (1 - T.MathUtils.smoothstep(m.equipAge, 0.63, 0.89))
        : 0
    support.pose(
      spread,
      time,
      seat + 0.12 * recoil,
      examine + 0.38 * ability,
      0.18 * reach + 0.15 * roll,
      (slot === 1 ? 1 - 0.84 * lift : 0.7) * (1 - ability) * (1 - ads) * (1 - examine) * (1 - reach),
    )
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
  const size = 192
  const colors = new Uint8Array(size * size * 4)
  const strip = (x) => Math.exp(-x * x)
  const base = new T.Color(0x301623),
    body = new T.Color(0xfec35d),
    white = new T.Color(0xfff3cb)
  const tone = new T.Color()
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const x = (2 * (i + 0.5)) / size - 1,
        y = (2 * (j + 0.5)) / size - 1
      const sweep = y - 0.32 * x + 0.14 * x * x
      const rim = Math.min(1, x * x + y * y)
      const luster =
        0.29 +
        0.27 * y +
        0.61 * strip((sweep - 0.49) / 0.25) -
        0.46 * strip((sweep + 0.14) / 0.17) +
        0.45 * strip((sweep + 0.48) / 0.11)
      const glint =
        0.86 * strip((x + 0.46 + 0.22 * y) / 0.091) +
        0.78 * strip((sweep - 0.64) / 0.055) +
        0.34 * strip((sweep - 0.13) / 0.034) +
        0.79 * strip((x - 0.54 - 0.28 * y) / 0.14) +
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

// A layered enamel shell with a cut-gem spine. Its finishes are batched
// separately. The tail is a stack of nested bezels on a sloping mounting face.
function makeArc(node, buildPart, paint, light) {
  const carbon = 0x231c39,
    violet = 0x422d69,
    violetSteel = 0x675c84,
    deep = 0x110c26
  const bright = 0xfff8eb,
    gild = 0xffedcb,
    antique = 0xbd894b
  paint.specular.setHex(0x504867)
  paint.shininess = 87
  paint.color.setScalar(0.98)
  const shell = solsticeShell()
  // The local z offset increases as the end cap folds down toward the glove.
  function tail(piece, tint, points, z, depth, bevel = 1) {
    const shape = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)))
    const geo = new T.ExtrudeGeometry(shape, {
      depth,
      bevelSegments: 3,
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
  const enamel = buildPart(node, paint, ({ piece, panel }) => {
    shell.bands(piece, false)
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
        [-175, -48],
        [-163, -91],
        [-133, -112],
        [9, -115],
        [10, -102],
        [-123, -99],
        [-147, -83],
        [-150, -46],
      ],
      3,
    )
    // Dark outer collar and inset, with an unbroken back surface under the jewel.
    tail(piece, carbon, shield, 68, 17, 3)
    tail(piece, violetSteel, scale(shield, 0.93), 86, 3, 1.2)
    tail(piece, deep, scale(shield, 0.87), 89, 2)
    tail(piece, violet, inlay, 92, 2)
    tail(piece, deep, scale(inlay, 0.83), 95, 2)
    tail(piece, violetSteel, scale(gem, 1.23), 98, 2)
    tail(piece, 0x4b318e, gem, 101, 2)
    // Midnight blue chamfers below the rising ivory sweep.
    for (const s of [-1, 1]) {
      panel(
        deep,
        s * 46,
        4,
        [
          [-139, -26],
          [-100, -18],
          [-7, 12],
          [28, 25],
          [49, 15],
          [65, -14],
          [35, -40],
          [-68, -44],
        ],
        1.7,
      )
      panel(
        violetSteel,
        s * 49,
        3,
        [
          [-119, -26],
          [-84, -18],
          [17, 17],
          [43, 12],
          [48, -12],
          [28, -28],
          [-44, -39],
        ],
        1,
      )
      panel(
        deep,
        s * 51,
        3,
        [
          [-102, -25],
          [19, 12],
          [40, 9],
          [44, -10],
          [23, -24],
          [-48, -36],
        ],
        1,
      )
      panel(
        violet,
        s * 53,
        2,
        [
          [-77, -24],
          [21, 6],
          [37, 5],
          [41, -9],
          [16, -19],
        ],
        0.7,
      )
      panel(
        deep,
        s * 52,
        4,
        [
          [-232, 17],
          [-182, 29],
          [-113, 14],
          [-181, 5],
        ],
        1,
      )
      panel(
        violet,
        s * 54.3,
        1.5,
        [
          [-210, 17],
          [-182, 26],
          [-143, 14],
          [-181, 8],
        ],
        0.5,
      )
      panel(
        carbon,
        s * 32,
        17,
        [
          [5, 49],
          [39, 64],
          [73, 67],
          [81, 41],
          [52, 43],
        ],
        1.7,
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
    }
    // The luminous meridian is set into the dark center of the crown.
    panel(
      deep,
      0,
      13,
      [
        [-338, 43],
        [-302, 56],
        [-241, 57],
        [-217, 52],
        [-236, 47],
        [-335, 39],
      ],
      1,
    )
    piece(new T.OctahedronGeometry(1).scale(21, 10, 49), violetSteel, 0, 54, 29)
    piece(new T.OctahedronGeometry(1).scale(15, 9, 37), deep, 0, 57, 30)
  })
  const { position: shellPos, normal, color: shade } = enamel.geometry.attributes
  for (let i = 0; i < shellPos.count; i++) {
    if (shade.getX(i) < 0.19) continue
    const z = shellPos.getZ(i)
    const sky = Math.max(0, normal.getY(i))
    const value = 1.02 + 0.13 * cos(0.035 * z) + 0.16 * sky
    shade.setXYZ(i, shade.getX(i) * value, shade.getY(i) * value, shade.getZ(i) * (value + 0.04))
  }
  const trim = buildPart(node, solsticeGold(), ({ piece, panel }) => {
    shell.bands(piece, true)
    piece(new T.OctahedronGeometry(1).scale(10, 6, 32), bright, 0, 62, 32)
    for (const s of [-1, 1]) {
      piece(shell.seam(s, 2, 8, 8, 0.85), antique)
      piece(shell.seam(s, 7, 17, 10, 0.68), bright)
      piece(shell.seam(s, 1, 14, 2, 1.3), bright)
      panel(
        bright,
        55.8 * s,
        1,
        [
          [-218, 17],
          [-190, 19],
          [-182, 31],
          [-175, 19],
          [-133, 14],
          [-175, 13],
          [-182, 1],
          [-191, 13],
        ],
        0.6,
      )
      panel(
        antique,
        56.9 * s,
        1,
        [
          [-195, 16],
          [-182, 26],
          [-168, 16],
          [-182, 6],
        ],
        0.4,
      )
      panel(
        bright,
        s * 50.5,
        3,
        [
          [-138, -26],
          [-127, -27],
          [-79, -41],
          [0, -43],
          [26, -37],
          [-4, -51],
          [-80, -48],
        ],
        1,
      )
      panel(
        gild,
        s * 48,
        4,
        [
          [6, -45],
          [37, -32],
          [66, -19],
          [54, -36],
          [34, -50],
          [5, -50],
        ],
        1,
      )
      panel(
        bright,
        s * 38,
        3,
        [
          [7, 52],
          [27, 64],
          [71, 69],
          [61, 60],
          [32, 60],
        ],
        1,
      )
      panel(
        gild,
        s * 48.6,
        1,
        [
          [33, -134],
          [50, -150],
          [77, -164],
          [68, -183],
          [45, -188],
        ],
        1,
      )
      panel(
        antique,
        s * 47.8,
        1,
        [
          [33, -92],
          [42, -100],
          [77, -159],
          [70, -158],
          [57, -140],
        ],
        0.7,
      )
      const edge = new T.CatmullRomCurve3([
        new T.Vector3(s * 25, 30, 86),
        new T.Vector3(s * 24, 5, 94),
        new T.Vector3(s * 18, -16, 100),
        new T.Vector3(s * 10, -31, 104),
        new T.Vector3(0, -41, 107),
      ])
      piece(new T.TubeGeometry(edge, 20, 1.3, 8), bright)
    }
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
    const reflection = 0.86 + 0.2 * cos(angle) + 0.46 * Math.pow(0.5 + 0.5 * sin(angle * 2.3), 4)
    color.setXYZ(i, color.getX(i) * reflection, color.getY(i) * reflection, color.getZ(i) * reflection)
  }
  // Carve the gem into two rings, leaving a smaller table at the center.
  // Paired facets catch the light independently as the prop turns.
  const jewel = new T.MeshPhongMaterial({
    vertexColors: true,
    shininess: 85,
    specular: 0xb7bfff,
    emissive: 0x2d0b63,
  })
  buildPart(node, jewel, ({ piece, panel }) => {
    piece(new T.OctahedronGeometry(1).scale(5, 3, 13), 0x784cea, 0, 66, 33)
    const cuts = [0xefe3ff, 0x693bbb, 0x381586, 0xb88cff, 0x4b22b5, 0xe0cfff]
    const ring = (size, depth) =>
      gem.map(([x, y]) => {
        const h = 4 + (y - 4) * size
        return [x * size, h, depth - 0.28 * h]
      })
    const outer = ring(1, 104),
      inner = ring(0.59, 111)
    function facet(a, b, c, tint) {
      const geo = new T.BufferGeometry()
      geo.setAttribute('position', new T.Float32BufferAttribute([...a, ...b, ...c], 3))
      geo.computeVertexNormals()
      piece(geo, tint)
    }
    for (let i = 0; i < gem.length; i++) {
      const j = (i + 1) % gem.length
      facet(outer[i], inner[i], outer[j], cuts[i])
      facet(outer[j], inner[i], inner[j], cuts[(i + 2) % cuts.length])
      facet(inner[i], [0, 4, 113], inner[j], cuts[(i + 4) % cuts.length])
    }
    for (const s of [-1, 1]) {
      panel(
        0xa484ff,
        s * 58,
        1.6,
        [
          [-191, 16],
          [-182, 23],
          [-172, 16],
          [-182, 9],
        ],
        0.75,
      )
      panel(
        0x5124ba,
        s * 50,
        1.5,
        [
          [37, -143],
          [52, -154],
          [73, -166],
          [65, -179],
          [47, -182],
        ],
        0.8,
      )
      panel(
        0xb899ff,
        s * 51.4,
        1.2,
        [
          [38, -146],
          [55, -157],
          [68, -168],
          [47, -175],
        ],
        0.5,
      )
    }
  })
  buildPart(node, light, ({ piece, panel }) => {
    panel(
      0xa186ff,
      0,
      7,
      [
        [-334, 46],
        [-300, 57],
        [-246, 58],
        [-228, 53],
        [-258, 51],
        [-290, 51],
      ],
      0.8,
    )
    panel(
      0xf4efff,
      0,
      3.6,
      [
        [-331, 47],
        [-298, 58],
        [-244, 59],
        [-256, 55],
        [-296, 54],
      ],
      0.45,
    )
    for (const s of [-1, 1]) {
      panel(
        0xe9e3ff,
        s * 54.8,
        1,
        [
          [-82, -23],
          [20, 4],
          [32, 2],
          [15, -6],
          [-46, -18],
        ],
        0.6,
      )
      panel(
        0x9d86ff,
        s * 54.6,
        1,
        [
          [-61, -24],
          [18, -12],
          [39, -7],
          [24, -17],
        ],
        0.5,
      )
      panel(
        0xf8f6ff,
        s * 55.3,
        1,
        [
          [-54, -17],
          [21, 3],
          [7, -4],
        ],
        0.5,
      )
      panel(0xefeaff, s * 59.3, 0.5, [
        [-188, 16],
        [-182, 22],
        [-181, 17],
        [-184, 14],
      ])
      panel(
        0xf1e6ff,
        s * 52.5,
        0.7,
        [
          [43, -152],
          [61, -164],
          [49, -170],
        ],
        0.5,
      )
      tail(
        piece,
        0x7249ec,
        [
          [s * 19, 55],
          [s * 39, 63],
          [s * 35, 49],
          [s * 20, 46],
        ],
        88,
        7,
        0.7,
      )
      tail(
        piece,
        0xfdffff,
        [
          [s * 21, 54],
          [s * 36, 60],
          [s * 32, 51],
          [s * 22, 49],
        ],
        96,
        1,
        0.5,
      )
    }
  })
}
