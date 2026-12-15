import { gloveMaterials, tailoredCuff } from './handSurface.js'
import { fingertip } from './fingers.js'
import { createJewelPose } from './jewelMotion.js'
import { applyEquip, poseAge } from './equipMotion.js'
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
      pose(spread, time, indexTap, wristAngle, roll, tucked = 0, lateral = 0) {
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
          .set(side * (0.73 - 0.19 * wristAngle - 0.61 * tucked + 0.31 * lateral),
            -0.66 - 0.22 * wristAngle + 0.46 * lateral, 0.87)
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
  const trim = new T.MeshPhongMaterial({ vertexColors: true, shininess: 54, specular: 0xba9f78 })
  const crystal = new T.MeshBasicMaterial({ vertexColors: true })
  makeArc(compact, buildPart, trim, crystal)
  const pair = [buildTide(buildPart), buildTide(buildPart)]
  const sky = branch(parent, 'free pose')
  sky.add(...pair.map((p) => p.node))
  const skyPose = createSkyKit(sky, buildPart, sweep, materials)
  const externals = [branch(parent, 'side import'), branch(sky, 'melee import')]
  const grips = createGrips(sky, pair, buildPart, sweep, materials)
  const gripWinds = grips.group
    .getObjectsByProperty('name', 'Bound cuff')
    .map((cuff, i) => windWake(cuff, i ? 1 : -1))
  const inverse = new T.Quaternion(),
    world = new T.Vector3()
  const poseJewel = createJewelPose(grove, compact, buildPart)
  const supportPose = new Float64Array(7)
  const odinPalm = new T.Quaternion().setFromEuler(new T.Euler(1.33, -1.51, -2.76, 'YXZ'))
  const cradle = new T.Quaternion(),
    handOrientation = new T.Quaternion(),
    rotation = new T.Euler()
  function update(time, m, examine, roll, reach, seat, phase, graphite, recoil = m.recoil ?? 0) {
    const { slot = 1, ads = 0, swap = 0, moving = 0, swayX = 0 } = m
    const blades = skyHands(m)
    const ability = m.castKind ? 0 : m.ability || 0
    const dual = slot === 3 && !blades
    const [pistol, melee] = externals
    compact.visible = slot === 2 && !blades && !graphite && !pistol.children.length
    pistol.visible = slot === 2 && !blades && !graphite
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
    // Only the glide uses the resting cuffs. A dash has its own full pose.
    const wind = (m.glide || 0) * 0.62
    if (dual) {
      for (const swirl of gripWinds) swirl(time, wind)
      return grips.update(time, m, examine, roll, phase, melee)
    }
    leftWind(time, wind)
    rightWind(time, wind)
    lead.wrist.scale.setScalar(1)
    support.wrist.scale.setScalar(1)
    // Seat the closed hand slightly lower on the taller two-handed shells.
    lead.wrist.position.set(58, graphite && slot === 1 ? -219 : -205, 144)
    lead.wrist.rotation.set(0, 0.03 * recoil + 0.02 * examine, 0.02 * roll)
    if (slot === 1 && m.weaponId === 'operator' && m.shotAge > 0.54 && m.shotAge < 1.54) {
      const t = m.shotAge
      const { smoothstep } = T.MathUtils
      const open = (1 - ads) * (1 - smoothstep(Math.max(m.reload ?? 0, m.inspect ?? 0, swap), 0, 0.09))
      const lift = open * smoothstep(t, 0.54, 0.78) * (1 - smoothstep(t, 1.34, 1.54))
      const sweep = open * smoothstep(t, 0.81, 0.98) * (1 - smoothstep(t, 1.12, 1.35))
      lead.wrist.position.x += 68 * lift + 15 * sweep
      lead.wrist.position.y += 148 * lift + 27 * sweep
      lead.wrist.position.z -= 110 * lift - 74 * sweep
      lead.wrist.rotation.set(-0.24 * lift, -0.42 * sweep, -0.57 * lift + 0.26 * sweep)
    }
    graphite?.sequence?.lead(lead.wrist)
    closedPalm.flex(recoil, examine, seat, time, (compact.visible || (slot === 2 && graphite)) && !m.reload ? m.inspect : 0)
    lead.pose(0.1 * swap, time, recoil, examine, 0.09 * recoil + 0.08 * roll)

    const hand = support.wrist
    const scan = m.inspect || 0
    const free =
      slot === 2 ? T.MathUtils.smoothstep(scan, 0, 0.12) * (1 - T.MathUtils.smoothstep(scan, 0.865, 1)) : 0
    hand.position.set(slot === 2 ? -87 : -108, slot === 2 ? -204 : -147, slot === 2 ? 100 : -342)
    // Blend out the wrap before the hand leaves the body. During the
    // transfer the shared animation must still meet the moving insert.
    const pose = graphite?.idle
    const wrap = pose ? (1 - examine) * (1 - reach) * (1 - swap) * (1 - ability) : 0
    if (wrap) {
      const { lerp } = T.MathUtils
      hand.position.x = lerp(hand.position.x, pose.handX, wrap)
      hand.position.y = lerp(hand.position.y, pose.handY, wrap)
      hand.position.z = lerp(hand.position.z, pose.handZ, wrap)
      if (slot === 1) hand.scale.setScalar(1 + wrap * 0.06)
    }
    const turn = sin(PI * T.MathUtils.smoothstep(scan, 0.4, 0.61))
    hand.position.z -= 54 * examine - 31 * turn
    const lateral = m.weaponId === 'odin' ? wrap : 0
    hand.rotation.set(-0.06 * examine, 0.08 * turn, 0.08 * turn, lateral ? 'YXZ' : 'XYZ')
    // Take the short arc into the vertical side contact and back.
    if (lateral) hand.quaternion.slerp(odinPalm, lateral)
    else if (m.weaponId === 'shorty') hand.rotation.z -= 0.10 * wrap
    else if (slot === 1) hand.rotation.x -= 0.035 * wrap
    else hand.rotation.z -= 0.025 * wrap
    const extension = applyEquip(hand, m, true, supportPose)
    const opening = graphite?.sequence ? graphite.sequence.support(hand) : poseJewel(hand, m)
    graphite?.animate(m, hand, recoil)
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
    const age = poseAge(m)
    const lift =
      slot === 1 && Number.isFinite(age)
        ? T.MathUtils.smoothstep(age, 0.08, 0.31) *
          (1 - T.MathUtils.smoothstep(age, 0.63, 0.89))
        : 0
    const tuck = pose?.tuck ?? (slot === 1 ? 1 : 0.7)
    support.pose(
      spread,
      time,
      seat + 0.12 * recoil,
      examine + 0.38 * ability,
      0.18 * reach + 0.15 * roll,
      tuck * (1 - 0.84 * lift) * (1 - ability) * (1 - ads) * (1 - examine) * (1 - reach),
      lateral,
    )
  }
  update.setCustom = (role, model) => {
    const socket = externals[role === 'side' ? 0 : 1]
    socket.clear()
    if (model) socket.add(model)
  }
  update.hasSide = () => externals[0].children.length > 0
  update.getKit = () => [externals[0].children[0] || compact, externals[1].children[0] || pair[1].node]
  return update
}

// The polished trim reflects a small virtual studio. Matcap coordinates follow
// the view direction, so the bands roll over the facets during inspection.
function solsticeGold() {
  const size = 192
  const colors = new Uint8Array(size * size * 4)
  const strip = (x) => Math.exp(-x * x)
  const base = new T.Color(0x68391a),
    body = new T.Color(0xf0bb4c),
    white = new T.Color(0xfff0c6)
  const tone = new T.Color()
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const x = (2 * (i + 0.5)) / size - 1,
        y = (2 * (j + 0.5)) / size - 1
      const sweep = y - 0.32 * x + 0.14 * x * x
      const rim = Math.min(1, x * x + y * y)
      const luster =
        0.57 +
        0.21 * y +
        0.61 * strip((sweep - 0.49) / 0.25) -
        0.37 * strip((sweep + 0.14) / 0.17) +
        0.45 * strip((sweep + 0.48) / 0.11)
      const glint =
        0.7 * strip((x + 0.46 + 0.22 * y) / 0.12) +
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

// The two reference views share a single rigid assembly. Register the long side
// contours to the flat artwork. The inset at the back is laid out on its own
// oblique plane to preserve its proportions in the hand-held view.
function makeArc(node, buildPart, paint, light) {
  const shell = solsticeShell()
  const charcoal = 0x32323c,
    black = 0x171720,
    slate = 0x4c4c59,
    gilt = 0xfffbdc,
    gold = 0xffefab,
    amber = 0xce9230
  paint.specular.setHex(0x414045)
  paint.shininess = 54
  paint.map = shell.lacquer()
  const side = (panel, tint, lateral, thickness, bevel, coords) =>
    panel(tint, lateral, thickness, coords.map(([x, y]) => shell.point(x, y)), bevel)
  function back(piece, tint, z, depth, bevel, outline, recessed = false) {
    const shape = new T.Shape(outline.map(([x, y]) => new T.Vector2(x, y)))
    const geo = new T.ExtrudeGeometry(shape, {
      depth,
      bevelSegments: 2,
      bevelThickness: bevel,
      bevelSize: bevel,
    })
    // Separate the two rows of bevels to prevent dark faces from
    // intersecting the narrow upper trim as the hand turns.
    if (recessed) z -= 3
    geo.applyMatrix4(new T.Matrix4().makeShear(0, 0, 0, recessed ? -0.17 : -0.31, 0, 0))
    piece(geo, tint, 0, 0, z)
  }
  const enamel = buildPart(node, paint, ({ piece, panel, box, disc }) => {
    shell.bands(piece, false)
    // Sculpted planes of the dark underbody and the narrower violet inset.
    side(panel, charcoal, 0, 68, 5, [
      [811, 329], [917, 308], [960, 309], [944, 344], [938, 368], [975, 426],
      [1008, 509], [1001, 533], [919, 558], [862, 426], [846, 404],
    ])
    side(panel, 0x5c486d, 0, 74, 2.8, [
      [912, 544], [978, 452], [1013, 513], [1005, 536], [916, 564],
    ])
    side(panel, 0x5b346f, 0, 17, 1.3, [
      [768, 350], [795, 349], [794, 361], [787, 382], [778, 396], [771, 401],
      [779, 382], [780, 369], [777, 358],
    ])
    // Recessed channel and a short bright crest.
    box(black, 0, 38, -124, 41, 6, 182, 2)
    box(black, 0, 52, -286, 23, 3, 15, 1)
    // Stepped charcoal surround. Its bottom edge turns inward around the gold tab.
    back(piece, black, 56, 22, 1.6, [
      [-32, 40], [32, 40], [47, -24], [47, -35], [34, -54], [-34, -54],
      [-47, -35], [-47, -24],
    ], true)
    back(piece, charcoal, 77, 4, 1.4, [
      [-30, 39], [30, 39], [45, -26], [33, -52], [-33, -52], [-45, -26],
    ], true)
    back(piece, black, 81, 2, 0.7, [[-17, 36], [17, 36], [12, -32], [-12, -32]], true)
    back(piece, 0x312143, 73, 9, 1.5, [
      [-34, 41], [-27, 57], [-18, 64], [18, 64], [27, 57], [34, 41],
    ])
    // Dark central jewel. Keep the centre quiet and put the glint on its rim.
    disc(black, 0, 18, 82, 10.2, 14, 12)
    disc(0x848297, 0, 18, 89.5, 7.2, 2, 12)
    disc(0x342846, 0, 18, 91.2, 5.8, 2, 12)
    disc(0x806986, -1, 20, 92.3, 1.3, 0.9, 8)
    for (const s of [-1, 1]) {
      // The subtle satin flute on the pearl terminates in a diagonal.
      side(panel, 0xcac7d9, s * 49.2, 1.3, 0.36, [
        [520, 269], [623, 269], [641, 286], [525, 286],
      ])
      side(panel, 0x898794, s * 50.1, 1, 0.3, [[525, 283], [634, 281], [640, 286], [526, 286]])
      side(panel, 0x393840, s * 44.3, 4, 1.15, [
        [533, 304], [790, 304], [827, 311], [867, 331], [822, 350], [688, 354], [552, 333],
      ])
      side(panel, 0x24232a, s * 47, 3, 0.7, [
        [538, 313], [665, 321], [776, 306], [826, 311], [821, 347], [692, 353], [550, 332],
      ])
      side(panel, slate, s * 48.7, 1, 0.35, [
        [536, 311], [666, 318], [768, 304], [670, 322], [542, 315],
      ])
      // Three bevels surround the triangular window beneath the rising white edge.
      side(panel, black, s * 46.3, 6.2, 1, [[802, 301], [937, 264], [966, 302]])
      side(panel, 0x717688, s * 50.2, 2.1, 0.7, [[822, 297], [936, 267], [958, 298]])
      side(panel, 0x302f3b, s * 52.2, 1.4, 0.7, [[833, 296], [934, 270], [952, 295]])
      side(panel, slate, s * 46.1, 5.8, 0.8, [
        [810, 302], [956, 300], [970, 306], [968, 319], [881, 337], [814, 324],
      ])
      side(panel, black, s * 49.8, 2, 0.6, [
        [823, 304], [964, 304], [970, 317], [886, 332], [831, 326],
      ])
      side(panel, 0x41384a, s * 37, 5, 2, [
        [829, 334], [913, 326], [939, 356], [986, 443], [912, 552], [853, 411],
      ])
      side(panel, 0x663f83, s * 40, 4.2, 2, [
        [880, 352], [918, 357], [961, 406], [983, 449], [913, 554], [857, 420],
      ])
      side(panel, 0xbc90e0, s * 43, 3, 1.8, [
        [883, 360], [915, 361], [955, 406], [980, 450], [919, 542], [868, 419],
      ])
      side(panel, 0x282735, s * 46, 4, 1, [[892, 332], [947, 323], [937, 366]])
      side(panel, black, s * 48, 2, 0.6, [[906, 337], [943, 326], [934, 356]])
      // A second triangle is cut into the lower tip of the same violet stripe.
      side(panel, charcoal, s * 40, 6, 1, [
        [927, 553], [989, 452], [1010, 511], [1002, 532],
      ])
      back(piece, slate, 82.4, 1.5, 0.6, [
        [s * 19, 32], [s * 27, 34], [s * 38, -20], [s * 19, -21],
      ], true)
      back(piece, 0x252537, 84, 1.1, 0.4, [
        [s * 20, 31], [s * 25, 33], [s * 36, -19], [s * 19, -20],
      ], true)
    }
  })
  const trim = buildPart(node, solsticeGold(), ({ piece, panel, box }) => {
    shell.bands(piece, true)
    box(gilt, 0, 51.5, -276, 42, 5, 134, 1)
    box(gold, 0, 60, -283, 16, 21, 9, 1.4)
    box(gilt, 0, 51, 7, 42, 7, 108, 1.1)
    // A single flowing loop, slim and tapered near both junctions.
    side(panel, gold, 0, 41, 2.6, [
      [691, 353], [733, 351], [725, 362], [723, 375], [726, 388], [734, 399],
      [748, 408], [764, 413], [790, 415], [810, 413], [822, 405], [831, 385],
      [821, 353], [825, 350], [855, 427], [844, 422], [832, 420], [799, 425],
      [772, 425], [751, 421], [733, 414], [717, 399], [704, 382],
    ])
    for (const s of [-1, 1]) {
      piece(shell.seam(s, 0, 16, 4, 0.82), gilt)
      side(panel, amber, s * 49.4, 2.1, 0.6, [[649, 252], [794, 257], [788, 267], [668, 267]])
      side(panel, gilt, s * 51, 2, 0.6, [
        [643, 248], [745, 248], [747, 255], [795, 256], [786, 264], [669, 264],
      ])
      side(panel, gilt, s * 51, 3, 1.3, [
        [774, 302], [808, 302], [802, 315], [783, 314],
      ])
      side(panel, amber, s * 51.6, 2.8, 0.65, [[826, 305], [891, 305], [906, 324], [875, 330], [833, 325]])
      side(panel, gold, s * 53.4, 2.8, 0.8, [[830, 307], [891, 307], [905, 323], [878, 328], [838, 320]])
      side(panel, gilt, s * 55.7, 2.3, 0.4, [[850, 307], [892, 308], [880, 326], [874, 324]])
      side(panel, gold, s * 50, 2.8, 0.5, [
        [893, 335], [950, 321], [942, 347], [943, 368], [937, 370], [900, 342],
        [912, 341], [934, 357], [940, 329],
      ])
      side(panel, gilt, s * 45, 4, 1, [
        [911, 565], [989, 444], [1017, 511], [1009, 538], [916, 568],
        [919, 562], [999, 530], [1005, 512], [987, 465], [925, 561],
      ])
      side(panel, 0xffeba2, s * 20, 4, 0.6, [
        [700, 354], [717, 388], [731, 404], [750, 415], [780, 420],
        [752, 419], [733, 410], [712, 387], [694, 354],
      ])
      back(piece, gilt, 82.4, 5, 0.8, [
        [s * 12, 37], [s * 17, 38], [s * 18, -10], [s * 11, -31],
      ], true)
    }
    back(piece, gold, 86, 4, 1, [
      [-34, 41], [34, 41], [35, 23], [19, 23], [15, 33], [-15, 33], [-19, 23], [-35, 23],
    ])
    // A recessed bridge and the bright outer facets meet on the same edge.
    side(panel, amber, 0, 16, 1, [
      [948, 294], [971, 300], [993, 337], [969, 334], [956, 327],
    ])
    for (const s of [-1, 1]) {
      side(panel, gilt, 10 * s, 2, 0.7, [
        [966, 298], [978, 296], [998, 316], [996, 326], [983, 313],
      ])
    }
    back(piece, amber, 87, 9, 1, [[-11, 4], [11, 4], [12, -33], [7, -42], [-7, -42], [-12, -33]])
    back(piece, gilt, 94, 12, 1.4, [[-12, 3], [12, 3], [12, -33], [-12, -33]])
    back(piece, gold, 95, 9, 0.7, [[-12, -33], [12, -33], [8, -41], [-8, -41]])
  })
  shell.project(enamel.geometry)
  const { position: panelPosition, color: panelTint } = enamel.geometry.attributes
  for (let i = 0; i < panelPosition.count; i++) {
    const y = panelPosition.getY(i),
      z = panelPosition.getZ(i)
    const pearl = panelTint.getX(i)
    if (y > 5 && pearl > 0.36) {
      const strength = 1.54 + 0.18 * cos(0.06 * z - 0.045 * y)
      panelTint.setXYZ(i, panelTint.getX(i) * strength, panelTint.getY(i) * strength, panelTint.getZ(i) * strength)
    }
  }
  // Angular changes of normal carry the gold highlights during the turn.
  const { position, color } = trim.geometry.attributes
  for (let i = 0; i < position.count; i++) {
    const angle = 0.026 * position.getZ(i) + 0.028 * position.getY(i) + 0.011 * position.getX(i)
    const reflection = 1.04 + 0.26 * cos(angle) + 0.54 * Math.pow(0.5 + 0.5 * sin(angle * 2.3), 4)
    color.setXYZ(i, color.getX(i) * reflection, color.getY(i) * reflection, color.getZ(i) * reflection)
  }
  buildPart(node, light, ({ piece, panel, box }) => {
    box(0xecffff, 0, 65, -277.6, 8, 14, 1.2, 0.4)
    for (const s of [-1, 1]) {
      side(panel, 0x97b2de, s * 53.4, 1.1, 0.4, [[854, 292], [932, 274], [945, 293]])
      side(panel, 0xeaf8ff, s * 54.5, 1.1, 0.3, [[868, 291], [932, 275], [896, 291]])
      side(panel, 0xaccffb, s * 44.9, 1.1, 0.6, [
        [957, 530], [984, 482], [997, 511], [994, 521], [964, 533],
      ])
    }
    // The lit U is continuous across the centre and inset into the violet bevel.
    back(piece, 0x9a6bff, 83, 3, 0.45, [
      [-19, 61], [-13, 64], [-8, 52], [8, 52], [13, 64], [19, 61],
      [15, 48], [9, 45], [-9, 45], [-15, 48],
    ])
    back(piece, 0xfbfcff, 86.2, 1, 0.4, [
      [-16, 61], [-12, 63], [-8, 51], [8, 51], [12, 63], [16, 61],
      [13, 50], [9, 47], [-9, 47], [-13, 50],
    ])
  })
}
