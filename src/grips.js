import { samplePose, flourish, clipLength, loosePose, fingerRelease } from './tideMotion.js'
import * as T from 'three'
const { sin, cos, PI } = Math
const { smoothstep } = T.MathUtils
const ink = 0x101622,
  dark = 0x1c2735,
  teal = 0x30424b,
  thread = 0x5a737c,
  skin = 0xd59375

// A padded glove is built around the local handle axis. The palm, the
// knuckles, and the chain anchor all move in the same frame.
function grasp(parent, right, buildPart, sweep, fabric) {
  const hand = new T.Group()
  hand.name = right ? 'Reverse grip' : 'Forward grip'
  parent.add(hand)
  const leather = new T.MeshPhongMaterial({ vertexColors: true, shininess: 21, specular: 0x303a45 })
  const flesh = new T.MeshPhongMaterial({ vertexColors: true, shininess: 14, specular: 0x271d1d })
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
        panel(
          teal,
          62,
          6,
          [
            [51, 28],
            [29, 51],
            [-24, 50],
            [-48, 20],
            [-20, -18],
            [25, -19],
            [48, -3],
          ],
          3,
        )
        panel(
          ink,
          66,
          3,
          [
            [53, 16],
            [40, 42],
            [-10, 51],
            [-20, 47],
            [27, 40],
            [51, 14],
          ],
          1,
        )
        panel(thread, 68, 1, [
          [42, 6],
          [30, -12],
          [-16, -14],
          [-32, 1],
          [-16, -10],
          [32, -9],
        ])
        panel(
          0xe6f8fa,
          68,
          3,
          [
            [-31, 12],
            [18, 2],
            [3, 13],
            [20, 32],
          ],
          0.6,
        )
        panel(teal, 70, 1, [
          [-15, 13],
          [17, 7],
          [25, 22],
        ])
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
          box(teal, open ? 34 : 17, open ? 64 : 65, z, 28, 13, 26, 6, 0, 0.06, open ? 1.96 : 0.2)
          box(thread, open ? 41 : 22, open ? 65 : 71, z, 14, 3, 16, 1, 0, 0, open ? 1.96 : 0.2)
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
          box(teal, open ? -42 : -13, open ? -42 : -57, z + 3, 24, 8, 26, 3, -0.04, 0, open ? -1.18 : 0.1)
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
    buildPart(hand, flesh, ({ piece }) => {
      if (right) {
        for (let i = 0; i < 4; i++) {
          const z = 56 - i * 34,
            f = 0.976 - i * 0.05
          piece(
            sweep(
              open
                ? [
                    [-16, -60, z * 1.12, 15 * f],
                    [-10, -71, z * 1.16, 16 * f],
                    [0, -89 * f, z * 1.25, 15 * f],
                    [12, -110 * f, z * 1.42, 14 * f],
                    [25, -126 * f, z * 1.55, 13 * f],
                    [37, -137 * f, z * 1.69, 12 * f],
                    [44, -142 * f, z * 1.75, 8 * f],
                    [48, -144 * f, z * 1.78, 2 * f],
                  ]
                : [
                    [15, -42, z + 1, 17 * f],
                    [25, -38, z, 18 * f],
                    [36, -21, z - 2, 18 * f],
                    [43, -2, z - 5, 16.9 * f],
                    [39, 15, z - 9, 16.5 * f],
                    [30, 31, z - 12, 15 * f],
                    [23, 35, z - 13, 9 * f],
                    [20, 35, z - 12, 2 * f],
                  ],
              18,
            ),
            [0xec9b80, 0xd78868, 0xc77c62, 0xb4705a][i],
          )
        }
        piece(
          sweep(
            open
              ? [
                  [28, 42, 19, 19],
                  [41, 37, 18, 23],
                  [59, 30, 16, 22],
                  [74, 25, 11, 20],
                  [89, 17, 4, 18],
                  [97, 11, -5, 15],
                  [100, 7, -11, 11],
                  [102, 5, -15, 2],
                ]
              : [
                  [28, 42, 19, 19],
                  [41, 37, 13, 23],
                  [54, 23, 2, 23],
                  [61, 7, -9, 21],
                  [61, -9, -20, 20],
                  [60, -20, -27, 17],
                  [58, -26, -31, 11],
                  [56, -29, -32, 2],
                ],
            20,
          ),
          skin,
        )
        piece(
          new T.SphereGeometry(1, 14, 10).scale(3, 12, 9),
          0xf4b29a,
          open ? 107 : 79,
          open ? 19 : -12,
          open ? 0 : -22,
          0.55,
          0.13,
          -0.14,
        )
      } else {
        for (let i = 0; i < 4; i++) {
          const z = -56 + i * 34,
            f = [0.97, 1.04, 0.97, 0.84][i]
          piece(
            sweep(
              open
                ? [
                    [8, 73, z * 1.11, 15],
                    [0, 85, z * 1.19, 15],
                    [-16, 104 * f, z * 1.35, 14],
                    [-32, 121 * f, z * 1.48, 13],
                    [-50, 131 * f, z * 1.65, 11],
                    [-59, 136 * f, z * 1.73, 3],
                  ]
                : [
                    [-34, 34, z, 15],
                    [-42, 19, z, 16],
                    [-40, -8, z, 16],
                    [-31, -25, z, 15],
                    [-14, -32, z, 12],
                    [-6, -32, z, 3],
                  ],
              14,
            ),
            0xbc735a,
          )
        }
        piece(
          sweep(
            [
              [25, -45, -55, 19],
              [23, -43, -67, 20],
              [20, -37, -90, 18],
              [15, -31, -108, 16],
              [13, -26, -119, 11],
              [12, -24, -123, 3],
            ],
            16,
          ),
          skin,
        )
        piece(new T.SphereGeometry(1, 14, 10).scale(3, 9, 13), 0xf2b29a, 31, -33, -101, 0.25, 0.2, -0.12)
      }
    })
  }
  const spread = new T.Group()
  shape(hand, false)
  shape(spread, true)
  for (let i = 0; i < hand.children.length; i++) {
    const mesh = hand.children[i],
      lifted = spread.children[i].geometry
    for (const key of ['position', 'normal']) mesh.geometry.morphAttributes[key] = [lifted.attributes[key]]
    mesh.updateMorphTargets()
  }
  if (right) {
    // Contact shading around the bent finger pads, baked in grip space.
    const geo = hand.children[1].geometry
    const { position, color } = geo.attributes
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i),
        y = position.getY(i),
        z = position.getZ(i)
      if (x < 50) {
        const l = 0.29 + 0.7 * smoothstep(x, 23, 42) + 0.12 * smoothstep(-y, -28, 19)
        color.setXYZ(i, color.getX(i) * l, color.getY(i) * l * l, color.getZ(i) * l * l)
      }
    }
  }
  const sleeve = new T.Group()
  sleeve.name = 'Bound cuff'
  parent.add(sleeve)
  buildPart(sleeve, flesh, ({ piece }) => {
    piece(
      sweep(
        [
          [-1, 0, -18, 37],
          [-2, -2, 9, 43],
          [0, 0, 78, 48, 46],
          [0, 0, 125, 52, 50],
          [2, -5, 151, 54, 52],
        ],
        24,
      ),
      skin,
    )
  })
  // Stitched bracer with flexible folds. The cuff and trim move with the
  // forearm, including during the cross-body follow-through.
  buildPart(sleeve, fabric, ({ piece }) => {
    const cross = (z, r) => [0.01 * z, -0.037 * z, z, r, 0.97 * r]
    piece(
      sweep(
        [
          [126, 53],
          [134, 57],
          [151, 57],
          [193, 62],
          [204, 64],
          [216, 62],
          [255, 66],
          [282, 69],
          [330, 73],
          [393, 80],
          [412, 77],
          [446, 81],
          [525, 86],
          [654, 91],
        ].map(([z, r]) => cross(z, r)),
        24,
      ),
      0x1d253d,
    )
    for (const [z, r, col, w] of [
      [125, 54, 0x10182a, 15],
      [140, 57, 0x365d79, 5],
      [146, 58, 0x4ed4d6, 3],
      [178, 61, 0x32425c, 9],
      [202, 65, 0x101827, 7],
      [328, 74, 0x32425c, 12],
    ]) {
      piece(sweep([cross(z, r - 2), cross(z + 1, r + 2), cross(z + w - 1, r + 2), cross(z + w, r)], 24), col)
    }
    for (let n = 0; n < 5; n++) {
      const a = (n * 2 * PI) / 5
      const cord = (z, r, offset, w) => [
        0.01 * z + r * cos(a + offset),
        -0.037 * z + 0.97 * r * sin(a + offset),
        z,
        w,
      ]
      piece(
        sweep(
          [cord(211, 64, 0, 1), cord(223, 64, 0.16, 4), cord(291, 69, 0.46, 5), cord(322, 73, 0.56, 1)],
          8,
        ),
        0x45516e,
      )
      piece(sweep([cord(225, 64, 0, 1), cord(241, 66, 0.12, 2), cord(282, 69, 0.28, 1)], 8), 0x4b9aa9)
    }
  })
  buildPart(sleeve, leather, ({ piece, box }) => {
    const band = (col, z1, z2, r, r2 = r) =>
      piece(
        sweep(
          [
            [0, 0, z1, r - 3],
            [0, 0, z1 + 3, r],
            [0, 0, z2 - 3, r2],
            [0, 0, z2, r2 - 3],
          ],
          24,
        ),
        col,
      )
    band(ink, -16, 32, 45, 49)
    band(dark, -11, 20, 49, 51)
    band(thread, 19, 24, 51)
    band(ink, 48, 101, 51, 54)
    band(teal, 54, 96, 53, 56)
    band(dark, 58, 94, 54, 57)
    band(0x4db4c3, 48, 54, 55)
    band(0x56c8d7, 96, 101, 56)
    for (let i = -1; i <= 1; i++) box(0x89a7b0, i * 9, 56, 76, 4, 3, 19, 1, 0, -0.45)
  })
  return { hand, sleeve }
}

// The strand connects recent positions of the moving edge in camera space.
// Sampling by elapsed time makes its length independent of refresh rate.
function createWake(group) {
  const count = 32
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
    blending: T.AdditiveBlending,
    vertexShader: `
      varying vec2 st;
      void main(){
        st=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 st;
      uniform float strength;
      void main(){
        float life=clamp(1.-st.y,0.,1.);
        float c=pow(st.x,2.5);
        float lip=exp(-abs(st.x-.964)*70.)+.42*exp(-abs(st.x-.87)*91.);
        float wash=sin(38.*st.x-7.*st.y);
        float streak=.84+.16*cos(117.*st.x+1.8*sin(st.y*7.));
        lip+=.36*exp(-abs(st.x-.64-.024*sin(st.y*7.))*122.);
        vec3 light=vec3(.025,.43,1.)*(.49*st.x+.74*c+.1*c*wash)*streak+vec3(.61,.96,1.)*lip;
        gl_FragColor=vec4(light,life*(.52+.48*life)*strength);
      }`,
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
    const add = n ? Math.min(count - 1, Math.floor(elapsed * 180 + 1e-8)) : 1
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
      const gate = width ? smoothstep(gain[rows], 0.02, 0.8) : 1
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

// The wrists use a continuous local basis rather than billboarding toward
// the camera. This prevents a sudden roll as an edge passes the reticle.
export function createGrips(sky, tools, buildPart, sweep, fabric) {
  const group = new T.Group()
  group.name = 'Paired grip'
  sky.add(group)
  const wakes = tools.map(() => createWake(group))
  const hands = tools.map((_, i) => {
    const h = grasp(group, !!i, buildPart, sweep, fabric)
    const fingers = h.hand.children[1]
    return {
      ...h,
      fingers,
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
  const axis = new T.Vector3(),
    pivot = new T.Vector3(),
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
        pose[0] += check * 15 * cos(loose[0] - 0.36)
        pose[1] += check * 17 * sin(loose[0] - 0.36)
        pose[5] += check * 9 * sin(loose[0] - 0.5)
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
          h.fromOpen = h.fingers.morphTargetInfluences[0]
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
      if (spin) {
        // Spin about two tilted palm axes. The balance point stays above
        // each glove while both ends sweep through depth, so the wake has
        // a narrow ellipse on one side and a wider arc on the other.
        const tilt = i ? -0.49 : 0.55
        axis.copy(Y).multiplyScalar(cos(tilt)).addScaledVector(X, sin(tilt))
        turn.setFromAxisAngle(axis, sign * 4 * PI * spin)
        pivot.set(0, 0, -112).applyQuaternion(item.quaternion)
        item.position.add(pivot)
        item.quaternion.premultiply(turn)
        pivot.set(0, 0, 112).applyQuaternion(item.quaternion)
        item.position.add(pivot)
        item.position.x -= sign * float * 12
        item.position.y += float * (i ? 140 : 129)
        item.position.z -= float * 31
        hand.position.y -= float * 24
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
      for (const mesh of hand.children) mesh.morphTargetInfluences[0] = open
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
        if (anchorMix > 0)
          pivot
            .set(0, 0, 124)
            .applyQuaternion(item.quaternion)
            .add(item.position)
            .lerp(hand.position, anchorMix)
        tool.hang(t, strength, swayX, check, sign, anchorMix > 0 ? pivot : undefined)
      }
      wakes[i](
        item,
        t,
        strength,
        m.tideId,
        radius,
        draw ? 0.119 : orbit ? 0.155 : 0.19,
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
          sign * (571 - 323 * across - 283 * crossDraw),
          (i ? -367 : -408) - 111 * across + 59 * crossDraw,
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
export function createTriggerPalm(wrist, buildPart, sweep, fabric) {
  const palm = new T.Group()
  palm.name = 'Closed lead palm'
  wrist.add(palm)
  const surface = new T.MeshPhongMaterial({ vertexColors: true, shininess: 24, specular: 0x302a30 })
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
    // Knuckle pads, two curved seams and a folded cuff.
    for (let i = 0; i < 4; i++) {
      const y = -83 - 35 * i,
        z = 10 + 6 * i
      piece(
        sweep(
          [
            [61, y + 3, z + 27, 21],
            [59, y, z, 22],
            [49, y - 1, z - 20, 22],
            [25, y - 3, z - 35, 20],
            [6, y - 5, z - 40, 19],
            [-24, y - 2, z - 37, 18],
            [-40, y, z - 26, 16],
          ],
          14,
        ),
        i % 2 ? ink : dark,
      )
      box(teal, 50, y, z - 17, 27, 25, 18, 4, 0.05, 0.5, 0)
      box(ink, 5, y - 4, z - 55, 39, 25, 10, 4)
    }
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
  buildPart(palm, surface, ({ piece }) => {
    for (let i = 0; i < 4; i++) {
      const y = -83 - 35 * i,
        z = 10 + 6 * i
      piece(
        sweep(
          [
            [-32, y, z - 34, 15],
            [-46, y + 1, z - 27, 16],
            [-54, y + 2, z - 13, 16],
            [-56, y + 2, z + 6, 15],
            [-54, y + 3, z + 21, 13],
            [-49, y + 5, z + 32, 9],
            [-46, y + 6, z + 34, 2],
          ],
          16,
        ),
        i === 0 ? 0xc88469 : 0xb77459,
      )
    }
    piece(
      sweep(
        [
          [-52, -90, 81, 23],
          [-56, -86, 61, 24],
          [-58, -79, 36, 22],
          [-59, -75, 7, 20],
          [-58, -72, -5, 19],
          [-56, -70, -14, 15],
          [-55, -70, -19, 8],
          [-54, -68, -21, 1],
        ],
        20,
      ),
      skin,
    )
    piece(new T.SphereGeometry(1, 14, 10).scale(3, 10, 14), 0xeab19b, -77, -72, 6, 0.18, -0.1, -0.13)
  })
  palm.position.set(-58, 205, -144)
  return palm
}
