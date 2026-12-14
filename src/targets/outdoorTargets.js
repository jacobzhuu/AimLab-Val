import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { createBot } from './bots.js'
import { dial, floaters } from '../arena/layout.js'
import { jettyPatch } from '../arena/jettyArt.js'

const pi = Math.PI
const iron = 0x403533,
  rim = 0x5e514d,
  dark = 0x251f24
const rad = T.MathUtils.degToRad

// One vertex-colour batch per moving assembly. The underside of the wing
// and the inside of the bolt recesses are deliberately much darker.
function assembly(parent) {
  const parts = []
  function add(g, x, y, z, c, rot = [0, 0, 0]) {
    if (g.index) g = g.toNonIndexed()
    g.deleteAttribute('uv')
    if (rot.isQuaternion) g.applyQuaternion(rot)
    else g.rotateX(rot[0]).rotateY(rot[1]).rotateZ(rot[2])
    g.translate(x, y, z)
    const n = g.attributes.normal
    const color = new T.Color(c)
    const data = new Float32Array(n.count * 3)
    for (let j = 0; j < n.count; j++) {
      const shade = 0.78 + 0.21 * n.getZ(j) + 0.33 * n.getY(j) - 0.11 * n.getX(j)
      data.set([color.r * shade, color.g * shade, color.b * shade], 3 * j)
    }
    g.setAttribute('color', new T.BufferAttribute(data, 3))
    parts.push(g)
  }
  function box(x, y, z, w, h, d, c, rot) {
    add(new T.BoxGeometry(w, h, d), x, y, z, c, rot)
  }
  function disk(x, y, z, r, d, c, n = 16) {
    add(new T.CylinderGeometry(r, r, d, n), x, y, z, c, [pi / 2, 0, 0])
  }
  function plate(vertices, z, d, c) {
    const shape = new T.Shape(vertices.map(([x, y]) => new T.Vector2(x, y)))
    add(new T.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false }), 0, 0, z, c)
  }
  function finish() {
    const mesh = new T.Mesh(mergeGeometries(parts), new T.MeshBasicMaterial({ vertexColors: true }))
    parent.add(mesh)
    return mesh
  }
  return { add, box, disk, plate, finish }
}

export function carrierModel(parent, art) {
  const group = new T.Group()
  parent.add(group)
  group.position.set(dial.x, dial.y, dial.z)
  group.rotation.y = -pi / 2
  const { box, disk, plate, finish } = assembly(group)
  const r = dial.radius
  disk(0, 0, -0.13, r + 0.034, 0.23, iron, 80)
  disk(0, 0, -0.033, r, 0.036, 0x8c7569, 80)
  const face = jettyPatch(art, 6, new T.CircleGeometry(r, 96))
  group.add(face)
  for (const s of [-1, 1])
    for (const t of [-1, 1]) {
      const corner = (points, c, z = 0.013, d = 0.083) =>
        plate(
          points.map(([x, y]) => [x * s, y * t]),
          z,
          d,
          c,
        )
      corner(
        [
          [1.47, 1.69],
          [1.73, 1.52],
          [1.73, 0.57],
          [1.58, 0.57],
          [1.58, 0.69],
          [1.63, 0.69],
          [1.63, 1.14],
          [1.21, 1.55],
          [0.74, 1.55],
          [0.74, 1.64],
          [0.43, 1.64],
          [0.43, 1.72],
        ],
        iron,
        -0.26,
        0.34,
      )
      corner(
        [
          [1.71, 1.42],
          [1.5, 1.35],
          [1.34, 1.56],
          [1.55, 1.66],
          [1.7, 1.51],
        ],
        iron,
      )
      corner(
        [
          [0.52, 1.68],
          [0.81, 1.52],
          [1.19, 1.25],
          [1.46, 0.91],
          [1.63, 0.59],
          [1.63, 0.8],
          [1.46, 1.22],
          [1.2, 1.47],
          [0.78, 1.67],
        ],
        0x352b28,
      )
      corner(
        [
          [1.51, 1.65],
          [1.69, 1.51],
          [1.69, 1.04],
          [1.52, 1.04],
          [1.15, 1.44],
          [1.15, 1.65],
        ],
        0x382d27,
      )
      for (const [x, y] of [
        [1.39, 1.64],
        [1.66, 1.46],
        [1.66, 0.64],
      ]) {
        disk(x * s, y * t, 0.105, 0.036, 0.02, rim, 8)
        disk(x * s, y * t, 0.119, 0.019, 0.012, 0xd3ba9f, 6)
      }
    }
  box(0.48, -1.77, 0.18, 5.92, 0.24, 1.09, 0x17151c)
  box(0.48, -1.62, 0.18, 5.84, 0.087, 1.12, rim)
  box(0.48, -1.67, 0.74, 5.93, 0.044, 0.03, 0x282029)
  for (const s of [-1, 1]) {
    box(1.12 * s, -1.555, 0.19, 0.42, 0.15, 0.47, 0xb8a694)
    box(1.12 * s, -1.58, 0.43, 0.067, 0.077, 0.03, iron)
    box(1.12 * s + 0.13, -1.58, 0.43, 0.049, 0.077, 0.03, iron)
  }
  plate(
    [
      [-0.45, -1.68],
      [-0.49, -1.45],
      [-0.34, -1.21],
      [0.34, -1.21],
      [0.49, -1.45],
      [0.45, -1.68],
    ],
    0.03,
    0.55,
    0x726052,
  )
  box(0, -1.5, 0.621, 0.92, 0.047, 0.09, 0xbca189)
  for (const x of [-0.33, 0.33]) disk(x, -1.58, 0.61, 0.034, 0.07, 0xdfc195)
  box(2.66, -0.28, -0.25, 1.61, 2.46, 0.19, iron)
  const shield = jettyPatch(art, 5)
  shield.position.set(2.66, -0.28, -0.149)
  shield.scale.set(1.56, 2.39, 1)
  group.add(shield)
  for (const side of [-1, 1]) {
    box(2.66 + side * 0.768, -0.28, -0.14, 0.037, 2.18, 0.077, 0x56433d)
    for (const edge of [-1, 1])
      box(2.66 + side * 0.685, -0.28 + edge * 1.105, -0.118, 0.248, 0.085, 0.05, iron, [
        0,
        0,
        -edge * side * 0.73,
      ])
  }
  disk(1.48, -1.11, 0.24, 0.163, 0.18, 0xf2c292)
  disk(1.48, -1.11, 0.343, 0.125, 0.04, 0xf79237)
  disk(1.46, -1.067, 0.366, 0.052, 0.02, 0xffdc96)
  finish()
  const bot = createBot()
  bot.group.position.set(2.66, -1.57, 0.58)
  bot.group.scale.setScalar(0.79)
  bot.group.visible = false
  // This is the unoutlined dark demonstration unit on the carriage.
  for (const part of bot.hitboxes) {
    const [body, outline] = part.parent.children
    outline.visible = false
    body.material = new T.MeshStandardMaterial({
      color: 0x758ba0,
      roughness: 0.69,
      metalness: 0.26,
      vertexColors: true,
    })
    const geo = body.geometry.clone()
    const colors = geo.attributes.color
    for (let i = 0; i < colors.count; i++) {
      const a = colors.getX(i),
        b = colors.getY(i),
        c = colors.getZ(i)
      if (c > 0.62 && b > 0.5) colors.setXYZ(i, 0.4, 2.8, 3)
      else {
        const v = 0.22 + Math.min(1, (a + b + c) * 1.55)
        colors.setXYZ(i, v, v, v)
      }
    }
    body.geometry = geo
    body.castShadow = false
  }
  bot.update(0, 0)
  group.add(bot.group)
  return { group, face, bot }
}

function wingModel(art) {
  const group = new T.Group()
  const { box, disk, plate, finish } = assembly(group)
  const octagon = [
    [-0.51, 0.44],
    [-0.44, 0.51],
    [0.44, 0.51],
    [0.51, 0.44],
    [0.51, -0.44],
    [0.44, -0.51],
    [-0.44, -0.51],
    [-0.51, -0.44],
  ]
  plate(octagon, -0.054, 0.09, 0x342a32)
  const target = jettyPatch(art, 4)
  target.position.z = 0.047
  group.add(target)
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) {
      box(0.473 * s, 0.4 * t, 0.01, 0.078, 0.15, 0.087, 0x3d3235)
      disk(0.445 * s, 0.421 * t, 0.06, 0.017, 0.019, 0x655551, 8)
    }
    box(s * 0.05, 0.552, 0, 0.024, 0.13, 0.042, iron)
    box(s * 0.063, -0.518, 0.01, 0.016, 0.05, 0.031, iron)
    disk(0, 0.592, 0, 0.044, 0.16, 0x5e5146)
  }
  box(0, -0.536, 0, 0.133, 0.017, 0.03, iron)
  box(0, 0.645, 0, 0.135, 0.093, 0.11, dark)
  // Faceted upper hull, stepped brow and inset luminous triangular sensor.
  plate(
    [
      [-0.32, 0.91],
      [0.32, 0.91],
      [0.27, 0.765],
      [0.11, 0.697],
      [-0.11, 0.697],
      [-0.27, 0.765],
    ],
    -0.16,
    0.34,
    0x634e35,
  )
  plate(
    [
      [-0.31, 0.92],
      [0.31, 0.92],
      [0.26, 0.873],
      [-0.26, 0.873],
    ],
    -0.163,
    0.36,
    0xb09468,
  )
  plate(
    [
      [-0.234, 0.978],
      [0.234, 0.978],
      [0.071, 0.694],
      [-0.071, 0.694],
    ],
    0.117,
    0.158,
    0x382d24,
  )
  plate(
    [
      [-0.2, 0.959],
      [0.198, 0.959],
      [0.052, 0.712],
      [-0.049, 0.712],
    ],
    0.275,
    0.018,
    0x886c4f,
  )
  plate(
    [
      [-0.15, 0.936],
      [0.15, 0.936],
      [0.038, 0.846],
      [-0.038, 0.846],
    ],
    0.294,
    0.009,
    0x30271e,
  )
  plate(
    [
      [-0.103, 0.921],
      [0.102, 0.921],
      [0.037, 0.88],
      [-0.036, 0.88],
    ],
    0.304,
    0.006,
    0xe1fffa,
  )
  for (const s of [-1, 1]) {
    box(0.059 * s, 0.782, 0.297, 0.009, 0.144, 0.012, iron, [0, 0, -s * 0.2])
    const edge = (vs, z, h, c) =>
      plate(
        vs.map(([x, y]) => [s * x, y]),
        z,
        h,
        c,
      )
    edge(
      [
        [0.24, 0.835],
        [0.305, 0.796],
        [1.105, 1.294],
        [1.092, 1.318],
        [0.337, 0.911],
      ],
      -0.074,
      0.134,
      0x74532a,
    )
    edge(
      [
        [0.305, 0.806],
        [1.105, 1.294],
        [0.397, 0.936],
        [0.296, 0.887],
      ],
      0.062,
      0.013,
      0x8e744d,
    )
    edge(
      [
        [0.3, 0.893],
        [1.09, 1.319],
        [0.34, 0.936],
      ],
      -0.075,
      0.154,
      0xb9a676,
    )
    box(0.317 * s, 0.857, 0, 0.085, 0.066, 0.18, 0x473929, [0, 0, s * 0.46])
    box(0.193 * s, 0.899, 0.096, 0.12, 0.131, 0.266, 0x887254, [0, 0, -s * 0.227])
    box(0.195 * s, 0.851, 0.105, 0.128, 0.025, 0.275, 0x59442c, [0, 0, -s * 0.227])
    disk(0.331 * s, 0.862, 0.105, 0.019, 0.021, 0x493523, 6)
  }
  finish()
  return group
}

export function aerialModels(parent, art) {
  const wing = wingModel(art)
  const targets = floaters.map(([x, y, z, w, yaw]) => {
    const group = wing.clone()
    group.position.set(x, y, z)
    group.rotation.set(0, rad(yaw), 0)
    group.scale.setScalar(w)
    parent.add(group)
    group.name = 'floating'
    return { group, y, width: w, delay: 0 }
  })
  // The distant craft have two stacked rotors and no hanging plate.
  const scout = new T.Group()
  const { box, disk, add, finish } = assembly(scout)
  box(0, 0, 0, 0.39, 0.19, 0.25, 0x3d3942)
  disk(0, -0.049, 0.126, 0.068, 0.03, 0x7195ac)
  box(0, 0.139, 0, 0.048, 0.227, 0.04, iron)
  box(-0.24, 0.051, -0.05, 0.32, 0.053, 0.1, 0x5b5d67, [0, 0, -0.29])
  for (const h of [0.171, 0.239])
    add(new T.TorusGeometry(0.391, 0.009, 4, 24), 0, h, 0, 0x737983, [pi / 2, 0, 0])
  finish()
  const rotor = assembly(scout)
  rotor.box(0, 0.171, 0, 0.78, 0.017, 0.066, 0x393a42)
  rotor.box(0, 0.239, 0, 0.066, 0.017, 0.78, 0x393a42)
  rotor.finish().name = 'rotor'
  for (const [x, y, z] of [
    [30, 4.34, 29],
    [36, 9.22, 21],
    [20, 5.92, 51],
    [17, 3.46, 61],
    [6, 6.6, 66],
    [-3, 5.16, 56],
    [-5, 2.24, 65],
  ]) {
    const group = scout.clone()
    group.position.set(x, y, z)
    group.name = 'drone'
    group.rotation.y = Math.atan2(7 - x, 37 - z)
    parent.add(group)
    targets.push({
      group,
      width: 0.68,
      delay: 0,
      rotor: group.getObjectByName('rotor'),
      center: group.position.clone(),
      yaw: group.rotation.y,
    })
  }
  return targets
}

// Fixed hanging plates only bob. The smaller twin-rotor craft patrol
// laterally across the horizon. Evaluate from time so motion is FPS independent.
// Group transforms are shared by rendering, hit testing and the break effect.
export function updateAircraft(aircraft, dt, time) {
  for (const [i, a] of aircraft.entries()) {
    a.delay = Math.max(0, a.delay - dt)
    a.group.visible = a.delay === 0
    if (!a.rotor) {
      a.group.position.y = a.y + 0.06 * Math.sin(time * 1.8 + i * 3.7)
      continue
    }
    const j = i - floaters.length
    const phase = time * (0.49 + 0.047 * (j % 4)) + j * 2.4
    const side = (3.6 + (j % 3) * 0.85) * Math.sin(phase)
    const depth = 1.15 * Math.sin(phase * 2)
    const c = Math.cos(a.yaw),
      s = Math.sin(a.yaw)
    a.group.position.set(
      a.center.x + c * side + s * depth,
      a.center.y + 0.74 * Math.sin(phase * 1.5),
      a.center.z - s * side + c * depth,
    )
    a.group.rotation.set(
      0.05 * Math.sin(2 * phase),
      a.yaw + 0.32 * Math.cos(phase),
      -0.17 * Math.sin(phase),
      'YXZ',
    )
    a.rotor.rotation.y = time * 26 + j
  }
}
