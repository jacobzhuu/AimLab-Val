import { wakeFragment } from './tideFinish.js'
import { fingertip, spreadFingers, fitBend } from './fingers.js'
import { tailoredCuff } from './handSurface.js'
import { samplePose, flourish, clipLength, loosePose, fingerRelease } from './tideMotion.js'
import * as T from 'three'
const { sin, cos, PI } = Math
const { smoothstep } = T.MathUtils
const ink = 0x111a29,
  dark = 0x222e40,
  teal = 0x36525f

// A padded glove is built around the local handle axis. The palm, the
// knuckles, and the chain anchor all move in the same frame.
function grasp(parent, right, buildPart, sweep, materials) {
  const hand = new T.Group()
  hand.name = right ? 'Reverse grip' : 'Forward grip'
  parent.add(hand)
  const { fabric, flesh } = materials
  // Model both ends of the finger curl with matching sections. Sweeping
  // the opened fingers with the same topology also gives us normal targets,
  // so light can move down the knuckles as each hand receives its prop.
  function shape(hand, open) {
    buildPart(hand, fabric, ({ piece, box, panel }) => {
      if (!right) {
        piece(
          sweep(
            [
              [23, 9, 99, 34, 42],
              [23, 11, 71, 42, 51],
              [22, 12, 32, 45, 57],
              [22, 13, -26, 47, 61],
              [20, 13, -59, 41, 57],
              [14, 12, -73, 33, 46],
            ],
            20,
          ),
          dark,
        )
        piece(
          sweep(
            [
              [20, 11, 88, 42, 48],
              [20, 9, 72, 44, 54],
              [21, 8, 65, 43, 52],
            ],
            20,
          ),
          ink,
        )
        // Segmented palm shield with folded leather edges and inset enamel.
        panel(
          ink,
          60,
          7,
          [
            [59, 24],
            [34, 52],
            [-19, 55],
            [-54, 30],
            [-51, 0],
            [-27, -23],
            [30, -23],
            [57, -4],
          ],
          3,
        )
        panel(
          0x415d69,
          64,
          5,
          [
            [49, 27],
            [30, 49],
            [-15, 51],
            [-47, 29],
            [-45, 2],
            [-23, -18],
            [27, -19],
            [51, -2],
          ],
          2,
        )
        panel(
          0x223443,
          67,
          3,
          [
            [49, 26],
            [27, 45],
            [-17, 47],
            [-45, 29],
            [-42, 4],
            [-21, -15],
            [29, -14],
            [47, 0],
          ],
          1,
        )
        panel(0x1a2636, 69, 1, [
          [43, 11],
          [16, 39],
          [-14, 40],
          [-39, 27],
          [-37, 10],
          [-14, -9],
          [22, -9],
        ])
        panel(0x648491, 69, 1, [
          [47, 27],
          [27, 47],
          [-21, 47],
          [14, 41],
          [31, 38],
        ])
        panel(0x79d5d7, 69, 1, [
          [48, 27],
          [34, 42],
          [16, 45],
          [31, 39],
        ])
        panel(0x6793a1, 69, 1, [
          [-41, 5],
          [-19, -14],
          [27, -14],
          [-16, -10],
        ])
        panel(
          0xd5eced,
          70,
          1.6,
          [
            [-31, 17],
            [2, 6],
            [20, 7],
            [5, 14],
            [12, 26],
            [24, 33],
            [-4, 27],
          ],
          0.4,
        )
        panel(0x59889b, 71, 1, [
          [-31, 17],
          [-4, 22],
          [13, 28],
          [24, 33],
          [-6, 27],
        ])
        panel(0x6bdcdd, 71, 1, [
          [-28, 14],
          [-3, 4],
          [10, 3],
          [-2, 8],
        ])
        for (let k = 0; k < 7; k++) {
          box(0x839da5, 68, 41.5, -16 + 6 * k, 1.1, 1.1, 3.3, 0.3)
          box(0x618390, 68, -9, -14 + 6 * k, 1.1, 1.1, 3.3, 0.3)
        }
        for (let k = 0; k < 3; k++) {
          box(ink, 47, 23, 58 + k * 6, 19, 47, 5, 2, 0.1, -0.37, 0.01)
          box(0x486578, 55 - k * 2, 23, 57 + k * 6, 3, 36, 2, 1, 0.1, -0.37, 0.01)
        }
        for (let i = 0; i < 4; i++) {
          const z = -56 + 34 * i
          piece(
            sweep(
              open
                ? [
                    [28, 27, z, 23, 16],
                    [22, 46, z, 20, 17],
                    [16, 63, z * 1.07, 18, 17],
                    [10, 75, z * 1.12, 17, 16],
                    [3, 81, z * 1.15, 16, 15],
                  ]
                : [
                    [40, 27, z, 29, 16],
                    [21, 44, z, 24, 17],
                    [0, 54, z, 21, 18],
                    [-22, 48, z, 19, 17],
                    [-37, 28, z, 17, 16],
                  ],
              14,
            ),
            ink,
          )
          box(teal, open ? 32 : 17, open ? 60 : 65, z, 32, 12, 28, 5, 0, 0.06, open ? 1.96 : 0.2)
          box(0x71909b, open ? 37 : 22, open ? 63 : 71, z, 5, 2, 17, 1, 0, 0, open ? 1.96 : 0.2)
        }
        piece(
          sweep(
            [
              [27, -20, 43, 27],
              [37, -32, 18, 27],
              [33, -42, -10, 25],
              [29, -45, -44, 23],
              [21, -44, -62, 20],
            ],
            16,
          ),
          dark,
        )
        box(ink, 54, -37, -23, 10, 24, 49, 5, 0.17, 0.25, 0.14)
        box(teal, 59, -36, -22, 8, 20, 41, 4, 0.17, 0.25, 0.14)
        piece(
          sweep([
            [29, -45, -43, 24],
            [24, -45, -53, 23],
            [22, -43, -63, 22],
          ]),
          ink,
        )
      } else {
        piece(
          sweep(
            [
              [-23, 10, -62, 28, 47],
              [-21, 21, -29, 35, 52],
              [-22, 25, 12, 43, 54],
              [-22, 21, 57, 34, 46],
              [-20, 21, 71, 29, 39],
            ],
            18,
          ),
          dark,
        )
        piece(
          sweep(
            [
              [-33, 12, 5, 41],
              [-29, 34, 18, 49],
              [-10, 59, 30, 51],
              [-5, 84, 41, 43],
            ],
            16,
          ),
          ink,
        )
        piece(
          sweep(
            [
              [-25, 22, -60, 33],
              [-6, 24, -48, 32],
              [15, 36, -29, 29],
              [26, 46, 0, 25],
              [34, 50, 16, 23],
            ],
            16,
          ),
          teal,
        )
        // Split pads contour the open palm and follow it back onto the grip.
        piece(
          sweep(
            [
              [1, -1, -53, 6, 9],
              [6, -5, -35, 10, 14],
              [11, -7, -11, 12, 16],
              [14, -10, 13, 11, 14],
              [10, -12, 39, 10, 12],
              [6, -12, 55, 6, 8],
            ],
            14,
          ),
          0x2f4353,
        )
        piece(
          sweep(
            [
              [3, 3, -53, 2],
              [14, 3, -35, 2.3],
              [20, 2, -11, 2.5],
              [21, 0, 13, 2.3],
              [18, -3, 39, 2],
              [8, -6, 51, 1],
            ],
            9,
          ),
          0x405764,
        )
        piece(
          sweep(
            [
              [4, 25, -44, 9],
              [14, 26, -27, 12],
              [19, 25, -7, 15],
              [23, 27, 12, 16],
              [26, 32, 26, 11],
            ],
            14,
          ),
          dark,
        )
        piece(
          sweep(
            [
              [12, 18, -43, 2],
              [23, 15, -29, 2],
              [28, 14, -7, 1.7],
              [32, 17, 10, 1.6],
              [33, 23, 23, 1],
            ],
            8,
          ),
          0x516976,
        )
        for (let j = 0; j < 4; j++) box(0x57717a, 21 - j * 0.6, -9, 6 + j * 7, 2, 1.3, 3.4, 0.5)
        for (let i = 0; i < 4; i++) {
          const z = 53 - i * 33,
            f = 1 - i * 0.04
          piece(
            sweep(
              open
                ? [
                    [-36, 4, z, 19 * f],
                    [-34, -19, z, 19 * f],
                    [-26, -37, z * 1.03, 18 * f],
                    [-21, -54, z * 1.1, 18 * f],
                    [-13, -67, z * 1.16, 16 * f],
                  ]
                : [
                    [-36, 4, z, 19 * f],
                    [-31, -21, z + 5, 19 * f],
                    [-13, -38, z + 4, 20 * f],
                    [5, -42, z, 21 * f],
                    [18, -39, z - 1, 19 * f],
                  ],
              16,
            ),
            ink,
          )
          piece(
            sweep(
              open
                ? [
                    [-20, -54, z * 1.1, 18 * f],
                    [-13, -65, z * 1.16, 18 * f],
                    [-10, -71, z * 1.19, 16 * f],
                  ]
                : [
                    [1, -41, z, 22 * f],
                    [14, -42, z, 22 * f],
                    [22, -39, z, 20 * f],
                  ],
              14,
            ),
            dark,
          )
          const padX = open ? -41 : -11,
            padY = open ? -39 : -54
          box(dark, padX, padY, z + 3, 32, 12, 29 * f, 5, -0.04, 0, open ? -1.18 : -0.36)
          box(
            teal,
            padX - (open ? 4 : 1),
            padY - (open ? 2 : 5),
            z + 3,
            23,
            6,
            23 * f,
            2,
            -0.04,
            0,
            open ? -1.18 : -0.36,
          )
          box(
            0x80b8c0,
            padX - (open ? 7 : 2),
            padY - (open ? 4 : 7),
            z + 3,
            6,
            2.7,
            16 * f,
            1,
            -0.04,
            0,
            open ? -1.18 : -0.36,
          )
          piece(
            sweep(
              open
                ? [
                    [-16, -61, z * 1.14, 18 * f],
                    [-13, -66, z * 1.17, 18.3 * f],
                    [-12, -68, z * 1.18, 17.5 * f],
                  ]
                : [
                    [12, -42, z, 22.5 * f],
                    [16, -41, z, 22.2 * f],
                    [19, -40, z, 21 * f],
                  ],
              16,
            ),
            0x415964,
          )
        }
        piece(
          sweep(
            [
              [-3, 52, 53, 25],
              [14, 48, 37, 29],
              [26, 43, 22, 26],
              [35, 39, 12, 24],
            ],
            18,
          ),
          ink,
        )
      }
    })
    buildPart(hand, flesh, ({ piece }) => spreadFingers(piece, right, open))
  }
  const spread = new T.Group()
  shape(hand, false)
  shape(spread, true)
  fitBend(hand, spread, right)
  const sleeve = new T.Group()
  sleeve.name = 'Bound cuff'
  parent.add(sleeve)
  tailoredCuff(sleeve, buildPart, sweep, materials)
  return { hand, sleeve }
}

// The strand connects recent positions of the moving edge in camera space.
// Sampling by elapsed time makes its length independent of refresh rate.
function createWake(group) {
  // At fast wrist rotations a 60 Hz chord cuts right across the arc. Fit
  // enough intermediate poses to cover the longest wake at the same rate.
  const samplesPerSecond = 420
  const count = Math.ceil(0.19 * samplesPerSecond) + 2
  const geo = new T.BufferGeometry()
  const vertices = new T.BufferAttribute(new Float32Array(count * 6), 3).setUsage(T.DynamicDrawUsage)
  const coords = new T.BufferAttribute(new Float32Array(count * 4), 2).setUsage(T.DynamicDrawUsage)
  const triangles = []
  for (let i = 2; i < count * 2; i += 2) triangles.push(i - 2, i - 1, i, i - 1, i + 1, i)
  geo.setAttribute('position', vertices)
  geo.setAttribute('uv', coords)
  geo.setIndex(triangles)
  const fade = { value: 0 }
  const material = new T.ShaderMaterial({
    uniforms: { strength: fade },
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    blending: T.NormalBlending,
    forceSinglePass: true,
    vertexShader: `
      varying vec2 st;
      void main(){
        st=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: wakeFragment,
  })
  const band = new T.Mesh(geo, material)
  band.name = 'Wake'
  group.add(band)
  band.frustumCulled = false
  band.visible = false
  let last = -10,
    n = 0,
    previousId
  const gain = new Float32Array(count)
  const ages = new Float64Array(count),
    tip = new T.Vector3(),
    base = new T.Vector3(),
    prev = new T.Vector3(),
    pivot = new T.Vector3(),
    prevQ = new T.Quaternion(),
    q = new T.Quaternion()
  const normal = new T.Vector3()
  let width = 0
  function row(index, at, center, orientation, radius) {
    ages[index] = at
    tip
      .set(0, 0, -429 - radius)
      .applyQuaternion(orientation)
      .add(center)
    base
      .set(0, 0, -156 - radius)
      .applyQuaternion(orientation)
      .add(center)
    // During a slash the edge often travels along its own axis. Give the
    // luminous crest width normal to that axis, even when viewed edge-on.
    if (width !== 0) {
      normal.set(0, 1, 0).applyQuaternion(orientation)
      // Give the stroke a camera-facing lip even at steep wrist rolls.
      normal.z *= 0.28
      normal.normalize()
      base.lerp(tip, 0.57).addScaledVector(normal, width)
    }
    vertices.setXYZ(index * 2, base.x, base.y, base.z)
    vertices.setXYZ(index * 2 + 1, tip.x, tip.y, tip.z)
  }
  let oldGain = 0
  let oldRadius = 0
  const current = new T.Vector3()
  return (item, t, strength, id, radius, life, crest) => {
    width = crest
    if (strength < 0.01 || !item.visible || t - last > 0.12 || t < last || previousId !== id) {
      n = 0
      band.visible = false
    }
    previousId = id
    if (strength < 0.01 || !item.visible) return
    // Reconstruct arcs around the hand between frames. Interpolating tip
    // positions instead would draw straight chords at high spin speeds.
    current.set(0, 0, radius).applyQuaternion(item.quaternion).add(item.position)
    const elapsed = t - last
    const add = n ? Math.min(count - 1, Math.floor(elapsed * samplesPerSecond + 1e-8)) : 1
    if (add > 0) {
      // Record emission as the edge travels. Raising the current glow
      // must not relight an earlier wind-up or a later drop of the arm.
      gain.copyWithin(add, 0, count - add)
      ages.copyWithin(add, 0, count - add)
      vertices.array.copyWithin(6 * add, 0, (count - add) * 6)
      for (let j = 1; j < add; j++) {
        const f = j / add
        gain[j] = strength + (oldGain - strength) * f
        pivot.lerpVectors(current, prev, f)
        q.slerpQuaternions(item.quaternion, prevQ, f)
        row(j, t - elapsed * f, pivot, q, radius + (oldRadius - radius) * f)
      }
      n = Math.min(count, n + add)
      last = t
      prev.copy(current)
      prevQ.copy(item.quaternion)
      oldGain = strength
      oldRadius = radius
    }
    gain[0] = strength
    row(0, t, current, item.quaternion, radius)
    let rows = 0
    for (; rows < n; rows++) {
      const k = (t - ages[rows]) / life
      const gate = width
        ? smoothstep(gain[rows], 0.02, 0.8)
        : radius < 0 && rows > 0
          ? smoothstep(ages[rows] - ages[n - 1], 0, 0.015)
          : 1
      const faded = 1 - gate * (1 - k)
      coords.setXY(2 * rows, 0, faded)
      coords.setXY(2 * rows + 1, 1, faded)
      if (k >= 1) {
        rows++
        break
      }
    }
    fade.value = strength
    band.visible = rows > 1
    geo.setDrawRange(0, Math.max(0, rows - 1) * 6)
    vertices.needsUpdate = coords.needsUpdate = true
  }
}

// In the crossed pose the forward grip is on screen right. These are
// the two balance points and tilted spin planes in view space. The broad
// side of each crest turns with the prop, not with the screen.
function orbitPhase(i, progress) {
  // The high pass reaches its first full turn sooner. Ease that lead
  // back to zero before the two independent catches.
  return i ? progress + 0.247 * sin(PI * progress) : progress
}

function drawOrbit(i, center, radius, direction, tangent, face) {
  const d = new T.Vector3(...direction).normalize()
  const axis = new T.Vector3().crossVectors(d, new T.Vector3(...tangent)).normalize()
  const x = new T.Vector3(...face).normalize()
  const z = d.clone().negate()
  const y = new T.Vector3().crossVectors(z, x).normalize()
  x.crossVectors(y, z)
  const basis = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z))
  const beat = orbitPhase(i, flourish('draw', i, 17 / (60 * clipLength('draw'))))
  const turns = (i ? 1 : -1) * 4 * PI
  basis.premultiply(new T.Quaternion().setFromAxisAngle(axis, -turns * beat))
  return { axis, basis, turns, center: new T.Vector3(...center), offset: 429 - radius }
}

const drawOrbits = [
  drawOrbit(
    0,
    [663, -307, -929],
    313,
    [-0.217, -0.478, -0.851],
    [-0.802, -0.411, 0.435],
    [-0.891, 0.453, -0.028],
  ),
  drawOrbit(1, [-458, 80, -893], 321, [0.006, -0.478, 0.878], [-0.97, 0.211, 0.122], [0.004, 0.878, 0.478]),
]

// The wrists use a continuous local basis rather than billboarding toward
// the camera. This prevents a sudden roll as an edge passes the reticle.
export function createGrips(sky, tools, buildPart, sweep, materials) {
  const group = new T.Group()
  group.name = 'Paired grip'
  sky.add(group)
  const wakes = tools.map(() => createWake(group))
  const hands = tools.map((_, i) => {
    const h = grasp(group, !!i, buildPart, sweep, materials)
    return {
      ...h,
      open: 0,
      lastSerial: -1,
      lastTime: -10,
      p: new T.Vector3(),
      q: new T.Quaternion(),
      tp: new T.Vector3(),
      tq: new T.Quaternion(),
    }
  })
  const X = new T.Vector3(),
    Y = new T.Vector3(),
    Z = new T.Vector3(),
    M = new T.Matrix4()
  const along = new T.Vector3(0, 0, 1),
    aim = new T.Vector3(),
    turn = new T.Quaternion()
  const pivot = new T.Vector3(),
    loose = new Float64Array(4),
    pose = new Float64Array(6)
  const rad = PI / 180
  function update(t, m, examine, roll, phase, custom) {
    const {
      moving = 0,
      swing = 0,
      heavy = false,
      cut = 0,
      swayX = 0,
      swayY = 0,
      swap = 0,
      airborne = 0,
      inspect = 0,
    } = m
    const side = m.tideSide ?? Math.sign(swing)
    let name = m.tideClip ?? (cut ? 'light' : inspect ? 'inspect' : '')
    if (name === 'light') name = heavy ? 'heavy' : m.tideStroke === 2 ? 'flat' : side > 0 ? 'right' : 'left'
    const u = m.tidePhase ?? (cut || inspect)
    const age = u * clipLength(name)
    const draw = name === 'draw',
      show = name === 'inspect',
      power = name === 'heavy'
    const check = show ? smoothstep(u, 0, 0.72) : 0
    for (let i = 0; i < 2; i++) {
      const h = hands[i],
        { hand, sleeve } = h,
        sign = i ? 1 : -1
      const tool = tools[i],
        item = tool.node
      const attack = i ? power || name === 'right' || name === 'flat' : name === 'left'
      const spin = flourish(name, i, u)
      const float = sin(PI * spin)
      const fade = name ? 0.17 : 1
      const gait = sin(phase + sign * 0.55) * moving * fade
      const breath = sin(2.62 * t + sign * 0.53) * fade
      samplePose(name, i, u, pose)
      loosePose(name, i, u, m.tideTurns ?? 0, loose)
      const release = loose[3]
      if (show && i) {
        pose[0] += check * 9 * cos(loose[0] - 0.36)
        pose[1] += check * 10 * sin(loose[0] - 0.36)
        pose[5] += check * 6 * sin(loose[0] - 0.5)
      }
      const drop = draw ? 0 : swap
      const a = (pose[3] - gait * 2.2 + breath * 1.3 - sign * swayX * 2) * rad
      const e = (pose[4] + gait * 1.6) * rad
      const twist = pose[5] * rad + 0.043 * breath + 0.06 * gait
      X.set(cos(a) * cos(e), sin(a) * cos(e), sin(e))
      Y.set(-sin(a), cos(a), 0)
      Z.set(-cos(a) * sin(e), -sin(a) * sin(e), cos(e))
      // Allow a short blend only when a live action was interrupted.
      if (h.lastSerial !== m.tideId) {
        h.blend =
          h.lastSerial !== -1 && t - h.lastTime < 0.095 && !!h.previous && (!draw || h.previous === 'inspect')
        if (h.blend) {
          h.follow =
            (name === 'flat' && h.previous === 'left') ||
            (name === 'left' && h.previous === 'right') ||
            (name === 'right' && h.previous === 'flat')
          h.fromAnchor = h.anchorMix ?? 0
          h.fromOpen = h.open
          h.p.copy(hand.position)
          h.q.copy(hand.quaternion)
          h.tp.copy(item.position)
          h.tq.copy(item.quaternion)
        }
        h.lastSerial = m.tideId
      }
      // The returning hand stays outside the frame through a combo.
      // Let the next hand rise independently rather than flashing idle.
      const join = h.follow ? (attack ? 0.101 : 0.175) : power ? 0.099 : 0.082
      const fadeIn = h.blend && name ? smoothstep(age, 0, join) : 1
      h.lastTime = t
      h.previous = name
      hand.position.set(
        pose[0] + gait * 15 + sign * (25 * drop) + swayX * 16,
        pose[1] +
          4 * breath +
          cos(phase * 2 + sign) * 10 * moving * fade -
          382 * drop +
          swayY * 12 -
          15 * airborne,
        pose[2] + 10 * gait,
      )
      hand.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z))
      hand.rotateZ(twist)
      hand.scale.setScalar(i ? 0.946 : 0.932)
      item.position.copy(hand.position)
      item.quaternion.copy(hand.quaternion)
      // The two faces are mounted in opposite directions. Only the
      // ornament rolls, leaving the finger rig and its grasp unchanged.
      const faceRoll = i ? PI : -0.235
      if (draw) item.rotateZ(faceRoll)
      let balance = 0
      let releaseGlow = 1
      if (spin) {
        // Lift from the hand, turn about the balance point and return it
        // to the palm. The wake interpolates that same pivot between ticks.
        const orbit = drawOrbits[i]
        const lift = smoothstep(spin, 0, 0.071) * (1 - smoothstep(spin, 0.795, 1))
        balance = orbit.offset * lift
        releaseGlow = spin < 0.5 ? smoothstep(lift, 0.87, 1) : smoothstep(lift, 0.08, 1)
        pivot.set(0, 0, -balance).applyQuaternion(item.quaternion).add(item.position)
        pivot.lerp(orbit.center, lift)
        turn.setFromAxisAngle(orbit.axis, orbit.turns * orbitPhase(i, spin))
        item.quaternion.slerp(orbit.basis, lift).premultiply(turn)
        item.position.set(0, 0, balance).applyQuaternion(item.quaternion).add(pivot)
        hand.position.x += float * (i ? 18 : -145)
        hand.position.y -= float * (i ? 148 : 143)
        hand.position.z += float * (i ? 32 : -47)
        hand.rotateZ(-sign * float * 0.55)
      }
      // The right blade traces a tilted circle around a nearly stationary
      // fist. The left stays low throughout inspection. Attacks can instead
      // pay out chain and swing past the wrist.
      let radius = release * loose[2]
      if (release > 0) {
        const a = loose[0],
          e = loose[1]
        X.set(cos(a) * cos(e), sin(a) * cos(e), sin(e))
        Y.set(-sin(a), cos(a), 0)
        Z.set(-cos(a) * sin(e), -sin(a) * sin(e), cos(e))
        turn.setFromRotationMatrix(M.makeBasis(X, Y, Z))
        item.quaternion.slerp(turn, release)
        item.rotateZ(release * (show ? 0.2 + 0.12 * sin(a) : -0.19 * sign))
        aim.set(0, 0, -radius).applyQuaternion(item.quaternion)
        item.position.add(aim)
        // Lift the orbit to the thumb side of the turned wrist. Offset the
        // anchor as well so the chain leaves the fist at its upper edge.
        if (show) {
          item.position.y += 98 * release
          item.position.z -= 35 * release
        }
      }
      // Keep the half turn out of the shortest-path quaternion blend.
      // Otherwise its sign can flip during the return to the wrist.
      if (!draw) item.rotateZ(faceRoll)
      // The forward palm seats slightly nearer the end of the wrap.
      // Fade this offset out before a release to keep the catch centred.
      if (!i) {
        const end = clipLength(name)
        const hold = draw
          ? smoothstep(age, 0.553, end)
          : name
            ? 1 - smoothstep(age, 0, 0.09) + (show ? 0 : smoothstep(age, end - 0.12, end))
            : 1
        // In the resting pose the left chevron rolls nearly edge on.
        // Open the two facets as the wrist enters the next flourish.
        item.rotateZ(1.82 * hold)
        aim.set(0, 0, 36 * hold).applyQuaternion(hand.quaternion)
        hand.position.add(aim)
      }
      let anchorMix = show ? release : smoothstep(radius, 42, 124)
      let open = Math.min(1, float * 1.66) + release * (show ? 0.095 : 0.15)
      open = Math.max(open, fingerRelease(name, i, age))
      if (fadeIn < 1) {
        hand.position.lerp(h.p, 1 - fadeIn)
        hand.quaternion.slerp(h.q, 1 - fadeIn)
        item.position.lerp(h.tp, 1 - fadeIn)
        item.quaternion.slerp(h.tq, 1 - fadeIn)
        anchorMix += (h.fromAnchor - anchorMix) * (1 - fadeIn)
        open += (h.fromOpen - open) * (1 - fadeIn)
        radius *= fadeIn
      }
      h.anchorMix = anchorMix
      h.open = T.MathUtils.clamp(open, 0, 1)
      for (const mesh of hand.children) {
        mesh.morphTargetInfluences[0] = h.open * h.open
        mesh.morphTargetInfluences[1] = 2 * h.open * (1 - h.open)
      }
      const center = power ? 0.3 : 0.18
      const slice =
        smoothstep(age, center - 0.088, center - 0.012) *
        (1 - smoothstep(age, center + 0.094, center + 0.226))
      const reel = power
        ? smoothstep(age, 1.01, 1.155) * (1 - smoothstep(age, 1.589, 1.734))
        : smoothstep(age, 0.77, 0.96) * (1 - smoothstep(age, 1.235, 1.364))
      const orbit = show && i
      const strength = attack
        ? Math.max(0.013, slice * (power ? 1.52 : 1.27), reel * 1.07)
        : orbit
          ? release * (0.41 + 0.106 * (m.tideRate ?? 0))
          : Math.min(1, float * 1.75) * 1.22
      item.visible = !custom.children.length
      if (item.visible) {
        if (anchorMix > 0) {
          aim
            .set(i ? 17 : -18, i ? -3 : 6, i ? (show ? 58 : -36) : -42)
            .applyQuaternion(hand.quaternion)
            .add(hand.position)
          pivot.set(0, 0, 124).applyQuaternion(item.quaternion).add(item.position).lerp(aim, anchorMix)
        }
        tool.hang(t, strength, swayX, check, sign, anchorMix > 0 ? pivot : undefined, float)
      }
      wakes[i](
        item,
        t,
        strength * releaseGlow,
        m.tideId,
        radius - balance,
        draw ? 0.188 : orbit ? 0.155 : 0.19,
        attack && age < center + 0.47 ? (power ? 134 : 107) * (name === 'flat' ? -1 : sign) : 0,
      )
      if (i) {
        custom.position.copy(item.position)
        custom.quaternion.copy(item.quaternion)
      }
      sleeve.position
        .set(i ? -7 : 19, i ? 60 : 12, i ? 29 : 69)
        .applyQuaternion(hand.quaternion)
        .add(hand.position)
      const across = attack ? smoothstep(-sign * hand.position.x, 0, 410) : 0
      const crossDraw = draw ? smoothstep(-sign * hand.position.x, 0, 240) : 0
      aim
        .set(
          sign * (571 - 323 * across - 283 * crossDraw) - (i ? 165 * check : 0),
          (i ? -367 - 225 * check : -408) - 111 * across + 59 * crossDraw,
          -199,
        )
        .sub(sleeve.position)
      sleeve.scale.set(0.96, 0.96, Math.max(0.93, aim.length() / 620))
      sleeve.quaternion.setFromUnitVectors(along, aim.normalize())
      sleeve.rotateZ(sign * 0.4)
    }
  }
  return { group, update }
}
// Wrap around the back of the prop. The thumb bridges the index knuckle and
// the heel of the hand. Keep rig coordinates independent of the inspection.
export function createTriggerPalm(wrist, buildPart, sweep, { fabric, flesh }) {
  const palm = new T.Group()
  palm.name = 'Closed lead palm'
  wrist.add(palm)
  buildPart(palm, fabric, ({ piece, box }) => {
    piece(
      sweep(
        [
          [40, -199, 139, 53, 45],
          [33, -183, 132, 70, 55],
          [24, -151, 118, 76, 57],
          [22, -115, 117, 73, 49],
          [23, -85, 110, 60, 41],
          [15, -67, 104, 41, 35],
        ],
        22,
      ),
      dark,
    )
    piece(
      sweep(
        [
          [54, -210, 141, 52],
          [38, -181, 127, 60, 52],
          [45, -145, 95, 49, 48],
          [48, -125, 45, 42, 54],
          [53, -134, 8, 32, 48],
        ],
        18,
      ),
      dark,
    )
    // Two curved seams and a folded cuff.
    piece(
      sweep(
        [
          [63, -174, 141, 55],
          [42, -148, 152, 43],
          [12, -129, 139, 40],
          [-17, -113, 125, 39],
          [-34, -101, 109, 34],
          [-46, -94, 88, 30],
          [-52, -89, 65, 27],
        ],
        20,
      ),
      teal,
    )
    piece(
      sweep(
        [
          [58, -173, 176, 18, 4],
          [29, -155, 180, 24, 6],
          [8, -143, 178, 25, 7],
          [-15, -126, 163, 21, 6],
          [-35, -115, 148, 13, 3],
        ],
        14,
      ),
      ink,
    )
    piece(
      sweep(
        [
          [28, -178, 181, 5],
          [-3, -163, 172, 5],
          [-28, -137, 154, 4],
          [-46, -116, 135, 3],
        ],
        12,
      ),
      0x344452,
    )
    piece(
      sweep(
        [
          [-39, -98, 98, 31],
          [-47, -92, 86, 33],
          [-53, -89, 69, 28],
        ],
        18,
      ),
      ink,
    )
    piece(
      sweep(
        [
          [-47, -94, 95, 30],
          [-51, -91, 82, 32],
          [-52, -91, 80, 32],
        ],
        18,
      ),
      dark,
    )
    box(ink, 71, -136, 152, 50, 64, 23, 8, 0.45, -0.41, 0.32)
    box(teal, 74, -135, 159, 45, 57, 20, 6, 0.45, -0.41, 0.32)
  })
  const fingers = []
  for (let i = 0; i < 4; i++) {
    // Preserve both joint positions while the fabric straightens over the
    // knuckle. The fingertip turns about a second axis at the cuff seam.
    const knuckle = new T.Group()
    knuckle.name = 'Lead knuckle ' + i
    knuckle.position.set(61, -80 - 35 * i, 37 + 6 * i)
    palm.add(knuckle)
    function pad(parent, open) {
      return buildPart(parent, fabric, ({ piece, box }) => {
        const dye = i % 2 ? ink : dark
        piece(
          sweep(
            [
              [0, 0, 0, 21],
              [open ? -14 : -2, -3, open ? -15 : -27, 22],
              [open ? -29 : -12, -4, open ? -27 : -47, 22],
              [open ? -48 : -36, -6, open ? -39 : -62, 20],
              [open ? -66 : -55, -8, open ? -47 : -67, 19],
              [open ? -86 : -85, -5, open ? -53 : -64, 18],
              [-100, -3, -55, 17],
            ],
            14,
          ),
          dye,
        )
        piece(new T.SphereGeometry(18.3, 16, 10), dye, -99, -3, -56)
        box(teal, open ? -21 : -11, -3, open ? -39 : -44, 27, 25, 18, 4, 0.05, open ? -0.61 : 0.5, 0)
        box(ink, open ? -50 : -56, -7, open ? -60 : -82, 39, 25, 10, 4, 0, open ? -0.46 : 0, 0)
      })
    }
    const glove = pad(knuckle, false)
    const flat = pad(new T.Group(), true).geometry
    for (const key of ['position', 'normal']) glove.geometry.morphAttributes[key] = [flat.attributes[key]]
    glove.updateMorphTargets()
    const digit = new T.Group()
    digit.name = 'Flex ' + i
    knuckle.add(digit)
    digit.position.set(-99, -3, -56)
    const f = [1, 1.024, 0.972, 0.844][i],
      bend = [-2, 4, 7, 12][i]
    buildPart(digit, flesh, ({ piece }) => {
      fingertip(
        piece,
        [
          [5, 0, -7, 15 * f],
          [-6, 0, -1, 16.9 * f],
          [-14, 1, 13, 17.6 * f],
          [-17, 2, 26, 16.6 * f],
          [-17 + bend * 0.2, 2, 37 * f, 16.3 * f],
          [-15 + bend * 0.5, 3, 47 * f, 15 * f],
          [-11 + bend * 0.75, 4, 56 * f, 12.8 * f],
          [-5 + bend, 5, 62 * f, 7 * f],
          [-2 + bend, 5, 64 * f, 0.9],
        ],
        [0, 1, 0],
        { shade: 0.96 - 0.068 * i, grip: 0.96 },
      )
    })
    fingers.push({ digit, knuckle, glove })
  }
  const thumb = new T.Group()
  thumb.name = 'Thumb flex'
  thumb.position.set(-52, -90, 81)
  palm.add(thumb)
  buildPart(thumb, flesh, ({ piece }) => {
    fingertip(
      piece,
      [
        [0, 0, 0, 23],
        [-4, 4, -17, 24],
        [-5, 8, -39, 21.5],
        [-6, 13, -54, 20.7],
        [-6, 16, -68, 19.6],
        [-5, 19, -80, 18.9],
        [-4, 20, -89, 17.2],
        [-2, 21, -96, 12],
        [0, 22, -100, 7],
        [1, 22, -102, 0.8],
      ],
      [0, -1, 0],
      { thumb: true, grip: 0.72 },
    )
  })
  palm.flex = (recoil, pose, seat, time, scan = 0) => {
    const squeeze = T.MathUtils.clamp(recoil, 0, 1)
    // The thumb opens the fan, the little finger closes first. For the
    // second view only the index follows the turn of the wrist.
    const fan = smoothstep(scan, 0.06, 0.164) * (1 - smoothstep(scan, 0.356, 0.466))
    const turn = smoothstep(scan, 0.464, 0.564) * (1 - smoothstep(scan, 0.792, 0.898))
    wrist.position.x += 12 * fan
    wrist.position.y -= 29 * fan
    wrist.position.z += 23 * fan
    for (let i = 0; i < fingers.length; i++) {
      const { digit, knuckle, glove } = fingers[i]
      const spread = fan + (1.5 - i) * 0.54 * fan * (1 - fan)
      const lift = i === 0 ? turn : 0
      const extension = spread * (0.73 + 0.27 * spread)
      glove.morphTargetInfluences[0] = 0.79 * extension + lift
      knuckle.rotation.set(
        -(0.14 + 0.037 * i) * spread + 0.32 * smoothstep(lift, 0.77, 1),
        -(0.79 - 0.06 * i) * spread - 1.285 * lift,
        0,
      )
      const angle =
        (i === 0 ? 0.134 : 0.027) * squeeze +
        (i * 0.013 - 0.049) * pose +
        0.03 * seat +
        0.006 * sin(time * 2.7 - i * 0.46)
      digit.rotation.set(
        0.015 * i + angle * 0.24 + (0.23 + 0.04 * i) * extension,
        angle - (1.97 - 0.062 * i) * extension - 1.666 * lift,
        0,
      )
    }
    const raised = fan + 0.7 * fan * (1 - fan)
    thumb.rotation.set(
      0.047 * pose - 0.031 * squeeze + 1.57 * raised + 0.074 * turn,
      0.039 * seat + 0.041 * pose + 0.018 * squeeze + 0.245 * raised,
      0.1 * raised,
    )
  }
  palm.position.set(-58, 205, -144)
  return palm
}
