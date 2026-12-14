import * as T from 'three'
import { hall, stairs as a, loft, loading, crates, score } from './layout.js'
import { roof, roofRows, remnants, trusses, girders } from './structure.js'
import masonry from '../art/masonry.webp?inline'
import west from '../art/loading.webp?inline'
import plaster from '../art/loft.webp?inline'

const timber = 0x957556,
  oak = 0x9e7046,
  dark = 0x574039,
  strap = 0x423c41,
  steel = 0x807771
const pi = Math.PI
export function crate({ crate: { box, iron }, shadow }, x, z, w, h, y = 0, paint = 0x99826a) {
  const d = w * 0.84
  box(x, y + h / 2, z, w, h, d, new T.Color(paint).multiplyScalar(0.62), null, 0.5)
  for (const s of [-1, 1]) {
    const face = z + s * (d / 2 + 0.041)
    for (const k of [-1, 1]) {
      box(x + k * (w / 2 - 0.064), y + h / 2, face, 0.12, h, 0.13, paint, null, 0.27)
      box(x, y + h / 2 + k * (h / 2 - 0.055), face, w, 0.113, 0.135, paint)
      box(x + s * (w / 2 + 0.014), y + h / 2 + k * (h / 2 - 0.055), z, 0.062, 0.112, d, paint)
    }
    iron([x - w * 0.43, y + h - 0.09, face], [x + w * 0.43, y + 0.09, face], 0.094, paint)
    iron(
      [x + s * w * 0.51, y + 0.08, z - d * 0.43],
      [x + s * w * 0.51, y + h - 0.08, z + d * 0.43],
      0.096,
      paint,
    )
    box(x + w * 0.39 * s, y + 0.05, z, 0.14, 0.11, d + 0.22, dark)
  }
  shadow(x, y, z, w * 1.95, d * 1.86)
}
function pier({ box, iron, add, wood }, x, z) {
  wood.box(x, 5.45, z, 1.03, 10.9, 0.97, oak, null, 0.32)
  box(x, 0.56, z, 1.26, 1.12, 1.23, 0x93857a, null, 0.52)
  box(x, 0.18, z, 1.32, 0.36, 1.3, 0x75685e, null, 0.48)
  const rivet = new T.CylinderGeometry(0.085, 0.085, 0.06, 8)
  for (const side of [-1, 1]) {
    iron([x, 5.68, z], [x + side * 1.32, 7.93, z], 0.52, oak)
    box(x + side * 0.22, 5.61, z + 0.505, 0.24, 1.02, 0.065, strap, [0, 0, -side * 0.34])
    add(rivet, x + side * 0.17, 5.69, z + 0.56, 1, 1, 1, steel, [pi / 2, 0, 0])
  }
  box(x, 5.24, z + 0.51, 0.48, 0.6, 0.085, strap)
  add(rivet, x, 5.19, z + 0.57, 1, 1, 1, steel, [pi / 2, 0, 0])
}
function loadingBay(kit) {
  const { box, iron, local, beam, add, shadow } = kit
  const { lip, top, ramp, platform, height } = loading
  const mid = (lip + hall.west) / 2,
    width = lip - hall.west
  box(mid, height / 2, (top + platform) / 2, width, height, top - platform, 0xa48d72, null, 0.38)
  for (let j = 0; j < 12; j++) {
    const h = (height * (j + 1)) / 12,
      d = (ramp - top) / 12
    box(mid, h / 2, ramp - d * (j + 0.5), width, h, d + 0.004, 0x916d50, null, 0.39)
  }
  box(mid, height / 2, (hall.back + platform) / 2, width, height, platform - hall.back, 0x745039)
  for (let j = 0; j < 8; j++) {
    const z = 2.38 - j * 1.79
    box(lip - 0.12, 0.52, z, 0.16, 1.04, 0.14, dark)
    iron([lip - 0.12, 1, z + 0.48], [lip - 0.12, 0.56, z], 0.103, dark)
    shadow(lip - 0.47, 0, z, 2.7, 3.1)
  }
  // Folded beds on the platform, one leaning down to the floor.
  const bed = (x, y, z, tilt) => {
    const point = (u, v, w) => [
      x + u * Math.cos(tilt) - v * Math.sin(tilt),
      y + v * Math.cos(tilt) + u * Math.sin(tilt),
      z + w,
    ]
    box(x, y, z, 2.6, 0.23, 1.11, 0x928276, [0, 0, tilt])
    for (const s of [-1, 1]) {
      beam(point(-1.3, -0.17, s * 0.58), point(1.3, -0.17, s * 0.58), 0.038, steel)
      for (const k of [-1, 1])
        beam(point(s * 1.3, -0.33, k * 0.57), point(s * 1.3, 0.19, k * 0.57), 0.035, steel)
      for (let j = -4; j <= 4; j++) {
        const w = j * 0.115
        beam(point(s * 1.3, 0.08, w), point(s * 1.3, 0.45 - 0.73 * w * w, w), 0.02, steel)
      }
      for (let j = 0; j < 10; j++) {
        const p = (t) => point(s * 1.3, 0.186 + 0.27 * Math.sin(t), 0.57 * Math.cos(t))
        beam(p((j * pi) / 10), p(((j + 1) * pi) / 10), 0.032, steel)
      }
    }
  }
  for (let j = 0; j < 3; j++) bed(-19.58, 1.49 + j * 0.29, -7.23, -0.04)
  bed(-17.66, 0.94, -7.21, -0.46)
  add(new T.IcosahedronGeometry(1, 1), -20.24, 1.63, 1.98, 0.77, 0.64, 0.64, 0x446237)
  box(-20.24, 1.52, 1.98, 1.47, 0.11, 1.25, dark)
  box(-20.28, 1.66, 0.21, 0.79, 0.93, 1.13, 0x786048)
  box(-13.09, 1.02, -10.2, 2.04, 2.1, 0.14, 0x907970, [-0.2, 0.04, -0.02])
  box(-16.9, 0.15, -2.63, 0.91, 0.08, 0.79, 0x877755, [-0.34, 0.15, 0])
  local()
}

function staircase({ box, iron }) {
  const tan = 0xd4aa83
  const x = (a.left + a.turn) / 2,
    w = a.turn - a.left,
    depth = a.landing - a.back
  box(x, a.rise / 2, (a.back + a.landing) / 2, w, a.rise, depth, tan, null, 0.4)
  const rail = (u, v) => {
    for (const t of [0, 0.5, 1]) {
      const p = u.map((k, i) => k + (v[i] - k) * t)
      box(p[0], p[1] + 0.42, p[2], 0.105, 0.85, 0.105, timber)
    }
    for (const h of [0.4, 0.81]) iron([u[0], u[1] + h, u[2]], [v[0], v[1] + h, v[2]], 0.09, timber)
  }
  for (let i = 0; i < a.steps; i++) {
    const t = (i + 0.5) / a.steps
    const z = a.front + (a.landing - a.front) * t
    const h = (a.rise * (i + 1)) / a.steps
    box(x, h / 2, z, w, h, (a.front - a.landing) / a.steps + 0.003, 0xc18c63, null, 0.36)
    box(x, h, z, w, 0.034, (a.front - a.landing) / a.steps + 0.014, timber)
    const u = a.turn + (a.right - a.turn) * t
    const upper = a.rise + ((a.height - a.rise) * (i + 1)) / a.steps
    box(
      u,
      upper / 2,
      (a.back + a.landing) / 2,
      (a.right - a.turn) / a.steps + 0.004,
      upper,
      depth,
      0xaf875f,
      null,
      0.43,
    )
    box(u, upper, (a.back + a.landing) / 2, (a.right - a.turn) / a.steps + 0.02, 0.04, depth, timber)
  }
  for (const side of [a.left, a.turn]) {
    const lo = [side, 0, a.front],
      hi = [side, a.rise, a.landing]
    iron(lo, hi, 0.164, tan)
    rail(lo, hi)
  }
  rail([a.left, a.rise, a.back], [a.left, a.rise, a.landing])
  const u = [a.turn, a.rise, a.landing],
    v = [a.right, a.height, a.landing]
  iron(u, v, 0.178, 0xc2b4a0)
  rail(u, v)
  rail(v, [a.right, a.height, loft.start])
  rail([a.right, a.height, loft.start], [loft.face, a.height, loft.start])
}

function gallery(kit) {
  const { local, box, beam, iron, wire, facade, shadow, add, dot } = kit
  const { face, start, end, posts, windows, storeEnd } = loft
  const inner = hall.east - face
  const cx = (face + hall.east) / 2
  // The gallery has an open, shaded storage bay beneath the floor.
  box(cx, 4.24, (start + end) / 2, inner, 0.69, end - start, 0x887569)
  box(
    (hall.east + a.right) / 2,
    4.41,
    (a.back + start) / 2,
    hall.east - a.right,
    0.44,
    start - a.back,
    0x745039,
  )
  for (let i = 0; i < 56; i++) {
    const z = hall.back + (i + 0.5) * 0.445,
      left = z < start ? a.right : face
    box((left + hall.east) / 2, a.height - 0.033, z, hall.east - left, 0.066, 0.44, 0x745039)
  }
  for (const z of posts) {
    const x = z === posts[0] ? face : 16.04
    box(x, 1.92, z, 0.24, 3.84, 0.23, z < -7 ? timber : strap)
    box(x, 0.035, z, 0.55, 0.07, 0.52, strap)
    shadow(x, 0, z, 1.1, 1.1)
  }
  box(16.07, 3.56, 0.22, 0.28, 0.58, 15.87, 0x312d2b)
  for (const h of [3.24, 3.84]) box(16.07, h, 0.22, 0.45, 0.09, 15.91, strap)
  for (let k = 0; k < 7; k++)
    for (let i = 0; i < 6; i++)
      box(
        15.899,
        3.39 + (i % 3) * 0.14,
        -7.22 + k * 2.33 + Math.floor(i / 3) * 0.145,
        0.044,
        0.054,
        0.054,
        steel,
      )
  kit.partition.box(cx, 2, storeEnd, inner, 4, 0.18, 0x827762)
  kit.partition.box(face + 0.08, 1.98, (end + storeEnd) / 2, 0.16, 4, end - storeEnd, 0x786c56)
  local(face, (start + 14.82) / 2, -pi / 2)
  const coat = facade(plaster, 22.2, 4.6, 3.8)
  const wallPanel = (u, y, w, h) => {
    coat(u, y, w, h).raycast = () => {} // Only the solid backing counts.
    kit.partition.box(u + w / 2 - 11.1, 3.8 + y + h / 2, -0.123, w, h, 0.24, 0x897658)
  }
  // Subdivide at the reveals. No opaque pane behind the mullions.
  let cursor = 0
  const sill = 5.74,
    head = 7.4
  for (const window of windows) {
    const u = window - start - 1.19
    wallPanel(cursor, 0, u - cursor, 4.6)
    wallPanel(u, 0, 2.38, sill - 3.8)
    wallPanel(u, head - 3.8, 2.38, 8.4 - head)
    cursor = u + 2.38
  }
  wallPanel(cursor, 0, end - start - cursor, 4.6)
  local()
  for (const z of windows) {
    for (const y of [sill, 6.31, 6.87, head]) kit.wood.box(face + 0.03, y, z, 0.19, 0.068, 2.42, 0x443630)
    for (let i = -2; i <= 2; i++) kit.wood.box(face + 0.035, 6.52, z + i * 0.592, 0.16, 1.84, 0.075, 0x40342f)
    for (const i of [-1, 1]) kit.wood.box(face + 0.083, 7.1, z + i * 0.89, 0.026, 0.5, 0.53, 0x433730, [-0.09, 0, 0])
  }
  for (const y of [4.16, 8.14]) box(face - 0.069, y, (start + end) / 2, 0.19, 0.46, end - start, 0x988272)
  for (const z of [start, storeEnd, end]) box(face - 0.026, 6.09, z, 0.23, 4.66, 0.26, 0x937f6d)
  // Landing partition. The closed door faces the stairwell. Access to the
  // switch room is through the clear opening at the east end of the wall.
  kit.partition.box(17.26, 6.55, start, 3.08, 3.86, 0.24, 0x806a56)
  kit.wood.box(17.84, 5.93, start - 0.16, 1.48, 2.56, 0.15, 0x4a3325)
  kit.wood.box(17.84, 5.93, start - 0.25, 1.26, 2.36, 0.07, 0x271c18)
  kit.wood.box(17.84, 6.34, start - 0.3, 0.81, 0.81, 0.054, 0x59402b)
  kit.wood.box(17.84, 6.34, start - 0.34, 0.69, 0.69, 0.02, 0x957a5c)
  box(17.27, 5.74, start - 0.31, 0.068, 0.21, 0.047, 0x956d4d)
  box(17.27, 5.76, start - 0.37, 0.106, 0.065, 0.092, steel)
  // Upper electrical room, cabinets, cable runs and the closed doors.
  box(cx, 6.67, end, inner, 4.24, 0.16, 0x877961)
  box(18.37, 9.65, (start + end) / 2, 5.26, 2.77, end - start, 0x634431)
  box(cx, 8.64, (start + end) / 2, inner, 0.2, end - start, 0x685039)
  for (const z of [-7.4, -1.42, 7.8, 13.9]) {
    box(cx, 8.01, z, inner, 0.52, 0.31, 0x817267)
    box(20.83, 6.27, z, 0.21, 3.66, 0.23, 0x75675a)
  }
  for (const [x, z, yaw] of [
    [20.82, 2.26, -pi / 2],
    [cx, 13.87, pi],
  ]) {
    local(x, z, yaw)
    box(0, 5.92, 0, 4.55, 2.53, 0.16, 0x5e5044, null, 0.38)
    for (let k = -1; k <= 1; k++) {
      box(k * 1.5, 5.92, 0.083, 1.46, 2.49, 0.035, 0x645548, null, 0.43)
      for (let i = -1; i <= 1; i++) {
        const u = k * 1.5 + i * 0.39
        for (const [r, d, c] of [
          [0.158, 0.175, 0x352622],
          [0.111, 0.23, 0xa98c72],
        ])
          add(new T.CylinderGeometry(r, r, 0.07, 10), u, 6.94, d, 1, 1, 1, c, [pi / 2, 0, 0])
        box(u, 6.94, 0.277, 0.024, 0.149, 0.018, strap, [0, 0, i])
        box(u, 5.28, 0.183, 0.27, 0.47, 0.087, 0x37231c)
        for (let j = 0; j < 2; j++) box(u, 5.95 + 0.19 * j, 0.156, 0.115, 0.097, 0.11, 0x947052)
      }
      wire([k * 1.5, 7.14, 0], [k * 2.32, 7.83, 0.05], 0.16)
    }
  }
  local()
  for (const [x, y, z] of [
    [15.57, 1.18, 9.68],
    [18.61, 5.83, -10.52],
  ]) {
    const w = x < 16
    box(x, y, z, w ? 0.12 : 1.46, 2.38, w ? 1.46 : 0.12, 0x36291f)
    box(x - (w ? 0.07 : 0), y + 0.34, z + (w ? 0 : 0.07), w ? 0.04 : 0.86, 0.86, w ? 0.86 : 0.04, 0x897464)
  }
  for (let k = 0; k < 5; k++) box(15.56, 3.47, 10.34 + k * 0.53, 0.07, 0.62, 0.44, 0x473f36)
  for (const [p, q] of [
    [
      [8, 3.75],
      [8, 2.55],
    ],
    [
      [8, 2.55],
      [11.7, 2.55],
    ],
    [
      [11.7, 2.55],
      [11.7, 2.88],
    ],
    [
      [11.7, 2.88],
      [13.08, 2.88],
    ],
    [
      [13.08, 2.88],
      [13.08, 0.88],
    ],
  ])
    beam([15.55, p[1], p[0]], [15.55, q[1], q[0]], 0.049, strap)
  box(20.94, 1.95, 0.12, 0.108, 3.9, 15.44, 0x4e4137)
  for (let j = 0; j < 11; j++)
    for (let k = 0; k < 18; k++)
      box(
        20.86,
        0.19 + j * 0.373,
        -7.29 + 0.933 * k + (j % 2) * 0.47,
        0.11,
        0.356,
        0.913,
        j % 3 === 0 ? 0x625446 : 0x5b4e42,
      )
  for (const z of [-5.71, 0.47, 6.5]) box(20.67, 1.98, z, 0.24, 3.96, 0.26, dark)
  for (const [u, v] of [
    [
      [2, 0],
      [2, 1.17],
    ],
    [
      [2, 1.17],
      [6, 1.17],
    ],
    [
      [6, 1.17],
      [6, 0],
    ],
    [
      [3, 1.17],
      [3, 3.8],
    ],
  ])
    beam([20.44, u[1], u[0]], [20.44, v[1], v[0]], 0.097, strap)
  for (const z of [-2.91, 4.61, 5.79, 6.92]) {
    crate(kit, 19.79, z, 1.3, 1.22, 0, 0x917659)
  }
  box(19.74, 0.41, 1.03, 1.67, 0.82, 5.9, 0x443328, null, 0.59)
  for (let j = 0; j < 12; j++)
    box(18.89, 0.43, -1.61 + j * 0.48, 0.093, 0.81, 0.46, 0x49382a, [-0.06, 0, 0.14])
  for (const [x, z, n] of [
    [17.15, -6.45, 1],
    [17.21, -5.53, 2],
    [18.18, -5.1, 1],
    [16.65, -7.52, 1],
  ]) {
    for (let j = 0; j < n; j++) {
      const paint = z < -7 ? 0x9a4031 : 0xba9168
      add(new T.CylinderGeometry(0.43, 0.43, 1.17, 16), x, 0.6 + j * 1.19, z, 1, 1, 1, paint, null, 0.51)
      for (const h of [0.04, 0.42, 0.83, 1.16]) dot(x, h + j * 1.19, z, 0.44, 0.043, 0x856856)
    }
    shadow(x, 0, z, 1.7, 2.02)
  }
}

export function createHall(kit) {
  const { box, local, facade, beam, iron, shadow } = kit
  const { back, west: xMin, east: xMax, pier: span } = hall
  local(0, back)
  box(0, 5.96, -0.34, 42.4, 12, 0.66, 0x855e43)
  facade(masonry, 42, 10.5)()
  local(xMin, 2.175, pi / 2)
  box(0, 5.96, -0.34, 25.65, 12, 0.66, 0x704a30)
  facade(west, 25.65, 10.5)()
  local()
  box(xMax + 0.22, 5.9, 2.18, 0.44, 12, 25.65, 0x7e664d, null, 0.45)
  // Close the returns behind the arch and the stair landing. The planks
  // meet a solid fascia instead of ending above a strip of visible sky.
  for (const sign of [-1, 1]) {
    box(sign * 15.83, 11.58, 14.67, 10.74, 0.56, 0.64, dark)
    box(sign * 10.49, 5.87, 14.35, 0.38, 11.85, 1.09, timber)
    box(sign * 15.83, -0.18, 14.16, 10.74, 0.33, 1.07, 0x544644)
  }
  box(18.54, 2.05, -9.02, 4.74, 4.37, 3.27, 0x756456)
  box(18.36, 11.4, 3.4, 5.3, 0.81, 21.58, dark)
  for (const x of [-20.57, -span, 0, span]) {
    pier(kit, x, back + 0.57)
    shadow(x, 0, back + 0.99, 2.88, 2.1)
  }
  // Raised plaster reveals, shutter boards and exposed conduit.
  for (const x of [-16.29, -14.96]) {
    box(x, 2.024, back + 0.068, 1.45, 0.124, 0.22, 0xada08a)
    for (const dx of [-0.59, 0.59]) box(x + dx, 3.34, back + 0.053, 0.088, 2.53, 0.148, 0xb09b86)
  }
  for (const [x, z, w, h, y] of [
    [-6.17, -10.38, 1.34, 2.74, 0],
    [-8.89, -10.23, 0.45, 2.31, 0],
    [-7.75, -10.42, 1.28, 0.46, 0],
  ]) {
    box(x, y + h / 2, z, w, h, 0.122, 0xae8771, [-0.12, 0, -0.047], 0.16)
  }
  for (const dx of [0, 0.085]) beam([8.9 + dx, 6.54, -10.38], [8.9 + dx, 0.57, -10.38], 0.026, strap)
  beam([8.9, 0.57, -10.38], [12.74, 0.57, -10.38], 0.041, strap)
  for (const y of [7.25, 7.74, 8.19]) box(7.91, y, -10.34, 2.35, 0.21, 0.49, steel, null, 0.39)
  for (const [x, z, w, h, upper, base = 0] of crates) {
    if (z > 25) continue // The two dock crates have distinct frames and cloth.
    const paint = x < -17 || z > 9 ? 0x977d5f : x > 15 ? 0x9b8069 : 0xaf9880
    crate(kit, x, z, w, h, base, paint)
    if (upper) crate(kit, x, z, w * 0.79, upper, h + base, paint)
  }
  loadingBay(kit)
  staircase(kit)
  gallery(kit)
  for (let s of [-1, 1]) {
    iron([s * 3.31, 6.69, -6.62], [s * 3.31, 8.27, -10.31], 0.092, strap)
    iron([s * 3.31, 6.69, -6.62], [s * 3.31, 5.63, -10.31], 0.081, strap)
    for (let j = 0; j < 4; j++)
      iron(
        [s * 3.31, 6.69 + (j % 2 ? -0.24 : 0.38) * j, -6.62 - j * 0.9],
        [s * 3.31, 6.69 + (j % 2 ? 0.38 : -0.24) * (j + 1), -7.52 - j * 0.9],
        0.05,
        steel,
      )
  }
  box(0, 7.32, score.z - 0.29, 0.78, 0.59, 0.59, dark)
}

// Branches are individual leaf clusters, so the sky is visible through them.
export function ivy({ add, random, beam }, x, y, z, length) {
  const leaf = new T.IcosahedronGeometry(1)
  for (let j = 0; j < 8; j++) {
    let u = x + (random() - 0.5) * 1.95,
      v = y,
      w = z + (random() - 0.5) * 0.48
    const count = 3 + Math.floor(length * (0.3 + random()) * 5)
    for (let i = 0; i < count; i++) {
      const d = (random() - 0.5) * 0.17
      beam([u, v, w], [u + d, v - 0.17, w + 0.021], 0.015, 0x515525)
      u += d
      v -= 0.17
      w += 0.021
      add(leaf, u + (i % 2 ? -0.085 : 0.085), v, w, 0.12, 0.17, 0.06, i % 3 === 0 ? 0x73923c : 0x466731, [
        0.23,
        i * 0.73,
        i * 0.5,
      ])
    }
  }
}

// The footage shows the underside of the broken hall and the clay caps on
// the quay eaves. Continue those tiles across the sound sections, stopping
// short of the splinters. Long half-rounds share the existing static batch.
function tileRoof({ box, add }) {
  const colors = [0xa55034, 0xa95532, 0xb05a39, 0x98432a, 0xa64b2b]
  const roll = new T.CylinderGeometry(1, 1, 1, 7, 1, true, pi / 2, pi)
  const edge = 21.16
  for (const [i, { z, left, right }] of roofRows.entries()) {
    const course = (from, to) => {
      box(
        (from + to) / 2,
        roof.top - 0.027,
        z,
        to - from,
        0.054,
        roof.step - 0.012,
        colors[(i * 7 + Math.floor(i / 4)) % colors.length],
        [0.036, 0, 0],
      )
    }
    course(-edge, right === null ? edge : left - 0.35)
    if (right !== null) course(right + 0.35, edge)
  }
  for (let i = -52; i <= 52; i++) {
    const x = i * 0.4
    let start
    for (let j = 0; j <= roofRows.length; j++) {
      const row = roofRows[j]
      const intact = row && (row.right === null || x < row.left - 0.44 || x > row.right + 0.44)
      if (intact && start === undefined) start = row.z - roof.step / 2
      if (!intact && start !== undefined) {
        const end = roofRows[j - 1].z + roof.step / 2
        add(
          roll,
          x,
          roof.top - 0.026,
          (start + end) / 2,
          0.091,
          end - start,
          0.087,
          i % 3 ? 0xc66a40 : 0xd07948,
          [pi / 2, 0, 0],
        )
        start = undefined
      }
    }
  }
  for (const side of [-1, 1]) {
    box(side * 21.08, roof.top, 1.82, 0.23, 0.14, 25.72, 0x613826)
    box(side * 21.08, roof.top + 0.062, 1.82, 0.25, 0.066, 25.69, 0xb66642)
  }
  for (const z of [-10.86, 14.51]) box(0, roof.top + 0.042, z, 42, 0.116, 0.19, 0xcc8054)
}

export function createRoof(kit) {
  const { local, box, add, iron, beam, random, pick } = kit
  const boards = [0x664939, 0x62402e, 0x684131, 0x695139, 0x5d4032]
  const plate = new T.CylinderGeometry(0.072, 0.072, 0.04, 8)
  const splinter = new T.ConeGeometry(1, 1, 5)
  function fracture(x, y, z, side, w) {
    for (let i = 0; i < 6; i++) {
      const length = w * (0.3 + random() * 2.4)
      add(
        splinter,
        x + side * length * 0.33,
        y + (random() - 0.5) * w * 0.43,
        z + (i - 2.5) * w * 0.132,
        w * 0.21,
        length,
        w * 0.13,
        pick(boards),
        [random(), 0, (-side * pi) / 2 + (random() - 0.5) * 0.47],
      )
    }
  }
  // The open bay starts above the front truss. The sheathing on either
  // side ends independently, with a few remnants above the broken chords.
  tileRoof(kit)
  const thickness = roof.top - roof.bottom - 0.042
  const level = roof.bottom + thickness / 2
  for (const { z, left, right, torn } of roofRows) {
    box((-21.24 + left) / 2, level, z, 21.24 + left, thickness, roof.step, pick(boards))
    if (right !== null) {
      box((right + 21.2) / 2, level, z, 21.2 - right, thickness, roof.step, pick(boards))
      fracture(left, 11.84, z, 1, 0.32)
      fracture(right, 11.84, z, -1, 0.32)
      if (torn) {
        const mid = right - 0.83,
          altitude = level - 0.13
        const width = 2.58
        for (let j = -1; j <= 1; j++)
          box(
            mid + j * 0.16,
            altitude,
            z + j * 0.49,
            width + (j === 0 ? 0.76 : 0),
            0.19,
            0.49,
            oak,
            [0.1, 0.08, -0.16],
          )
        box(mid - 0.44, altitude - 0.12, z, 0.27, 0.32, 1.82, timber, [0.1, 0.08, -0.16])
        for (const sign of [-1, 1])
          fracture(mid + sign * width * 0.46, altitude - 0.073 * width * sign, z, sign, 0.41)
      }
    }
  }
  // Broken roof over the rear vault, seen from below during the ascent.
  // Each hanging patch is carried by its own torn purlin. Keep the front
  // truss and the opening above the score screen untouched.
  for (const [z, edge, end, slope] of remnants) {
    const y = 11.22
    const pitch = Math.atan(slope)
    const length = end - edge
    box((edge + end) / 2, y + (length * slope) / 2, z, length, 0.42, 0.38, timber, [0, 0, pitch])
    for (let j = -2; j <= 2; j++) {
      const width = length - (0.3 + 0.47 * Math.cos(z * 7 + j * 4))
      box(
        edge + width / 2,
        y + 0.312 + (width * slope) / 2,
        z + 0.337 * j,
        width,
        0.185,
        0.329,
        boards[j + 2],
        [0, 0, pitch],
      )
      add(
        splinter,
        edge + width,
        y + 0.322 + width * slope,
        z + 0.337 * j,
        0.093,
        0.45,
        0.099,
        boards[j + 2],
        [0, 0, -pi / 2 + pitch],
      )
    }
    box(end - 0.357, y + length * slope - 0.025, z, 0.18, 0.463, 0.411, strap, [0, 0, pitch])
  }
  iron([-0.36, 10.9, 10.56], [3.68, 9.1, 10.41], 0.34, oak)
  iron([3.68, 9.1, 10.41], [6.21, 10.74, 11.86], 0.37, timber)
  box(3.68, 9.1, 10.41, 0.55, 0.64, 0.47, strap, [0, 0.08, 0.22])
  for (const d of [-0.15, 0.15]) add(plate, 3.69, 9.1 + d, 10.666, 1, 1, 1, steel, [pi / 2, 0, 0])
  // Closely spaced cross-joists below the remaining sheathing.
  for (let j = 0; j < 11; j++) {
    const z = -9.78 + j * 2.18
    const edge = z > -1.4 ? -0.32 : 21
    box((-21 + edge) / 2, 11.31, z, 21 + edge, 0.34, 0.32, 0x745039, null, 0.47)
    if (edge < 0) box(15.81, 11.31, z, 10.38, 0.34, 0.32, 0x745039, null, 0.5)
    for (const side of [-1, 1]) box(side * 20.61, 11.06, z, 0.58, 0.18, 0.58, strap)
  }
  for (let x = -20; x <= 20; x += 2) {
    if (x > 0 && x < 10) box(x, 11.52, -6.24, 0.17, 0.41, 9.17, timber)
    else box(x, 11.51, 1.79, 0.21, 0.46, 25.37, 0x745039)
  }
  for (const z of trusses) {
    for (const s of [-1, 1]) {
      const broken = z === 5.72 && s === 1
      const end = broken ? 9.35 : 0
      box((s * (21 + end)) / 2, 10.83, z, 21 - end, 0.85, 0.71, oak, null, 0.38)
      if (broken) fracture(9.35, 10.83, z, -1, 0.8)
      for (const x of [0, 10.13, 20.55]) {
        if (x === 0 && (s < 0 || z === 5.72)) continue
        box(x * s, 9.42, z, 0.57, 3.02, 0.59, timber)
        box(x * s, 8.22, z + 0.31, 0.43, 0.86, 0.084, strap)
        for (const h of [7.97, 8.34, 8.56]) add(plate, x * s, h, z + 0.371, 1, 1, 1, steel, [pi / 2, 0, 0])
      }
    }
  }
  for (const [x, start, end] of girders) {
    if (start > 0) {
      box(x, 8.05, (start + end) / 2, 0.86, 0.78, end - start, timber)
      continue
    }
    const split = end < 13.6
    const mid = (end - 10.63) / 2
    box(x, 8.01, mid, 0.89, 0.86, end + 10.63, 0x886039, null, 0.49)
    if (split) {
      local(x, end, -pi / 2)
      fracture(0, 8.03, 0, 1, 0.87)
      local()
      local(x, 7.58, pi / 2)
      fracture(0, 8.03, 0, 1, 0.86)
      local()
    }
    for (let z = -8.87; z < end; z += 2.85) {
      for (const side of [-1, 1]) {
        box(x + 0.45 * side, 7.94, z, 0.064, 0.78, 0.37, strap)
        for (const h of [7.74, 8.12]) add(plate, x + 0.491 * side, h, z, 1, 1, 1, steel, [0, 0, pi / 2])
      }
      box(x, 7.54, z, 0.87, 0.11, 0.43, dark)
    }
  }
  // Exposed steel chord and overlapping plates above the sign.
  for (const x of [-5.72, 5.72]) {
    for (let i = 0; i < 5; i++) {
      const u = x + (i - 2) * 1.52
      iron([u - 0.8, 9.45, -1.64], [u + 0.1, 10.27, -1.64], 0.165, strap)
      iron([u + 0.1, 10.27, -1.64], [u + 0.81, 9.45, -1.64], 0.144, strap)
    }
  }
  for (const side of [-1, 1]) {
    box(7.26 * side, 9.36, -1.24, 0.39, 2.59, 0.46, steel, [0.08, 0.03, 0.6 * side], 0.4)
    box(7.66 * side, 9.84, -1.23, 0.74, 0.68, 0.68, 0x777170, [0.08, 0.03, 0.58 * side])
    box(5.88 * side, 8.47, -1.61, 0.33, 0.33, 0.43, strap)
    box(3.15 * side, 8.47, -1.61, 0.33, 0.33, 0.43, strap)
    box(0.29 * side, 8.92, 1.32, 0.16, 0.65, 0.46, strap, [0.02, 0.07, side * 0.35])
    add(plate, 0.27 * side, 8.88, 1.57, 1, 1, 1, steel, [pi / 2, 0, 0])
  }
  box(0, 9.45, -1.62, 19.39, 0.36, 0.4, steel)
  box(0, 10.24, -1.64, 20.5, 0.3, 0.41, strap)
  for (const s of [-1, 1]) {
    const p = (x, y, z = -1.61) => [x * s, y, z]
    iron(p(6.9, 10.49), p(7.69, 8.17), 0.485, steel)
    iron(p(7.69, 8.17), p(9.54, 10.17), 0.205, steel)
    iron(p(7.28, 9.98), p(5.52, 8.47), 0.201, steel)
    iron(p(5.52, 8.47), p(3.08, 8.47), 0.164, steel)
    iron(p(5.62, 8.48), p(3.43, 9.47), 0.134, steel)
    iron(p(3.43, 8.48), p(5.64, 9.47), 0.125, steel)
    iron(p(3.16, 8.47), p(3.16, 9.51), 0.29, steel)
    iron(p(3.16, 8.5), p(3.16, 8.5, -10.45), 0.214, steel)
    iron(p(3.16, 8.5, -1.92), p(-3.16, 8.5, -9.17), 0.218, steel)
    for (let j = 0; j < 2; j++) {
      if (j && s > 0) continue
      const x = s * (10.12 + 6.13 * j),
        end = s < 0 ? 12.3 : 1.09
      box(x, 6.98, (-8.52 + end) / 2, 0.216, 0.24, 8.52 + end, steel)
      box(x, 6.85, (-8.52 + end) / 2, 0.25, 0.055, 8.52 + end, strap)
      for (let z = -8.2; z < end; z += 1.56) {
        for (const t of [-0.07, 0.07]) box(x - s * 0.149, 7.25, z + t, 0.076, 0.62, 0.056, strap)
        box(x, 6.79, z, 0.32, 0.092, 0.205, steel)
      }
    }
    if (s === 1) {
      iron([10.12, 7, 1], [10.09, 6.55, 3.43], 0.174, steel)
      iron([10.11, 6.55, 3.43], [10.82, 6.53, 5.21], 0.189, steel)
      box(10.23, 6.76, 4.05, 0.12, 1.14, 0.117, steel, [-0.43, 0.26, 0.25])
    }
  }
  for (const x of [1.14, 3.76, 6.61, 7.93, 9.19]) ivy(kit, x, 11.97, -1.19, x > 5 ? 2.52 : 0.86)
  for (const h of [8.9, 9.22]) beam([-20, h, 12.74], [15, h, 12.74], 0.104, strap)
}
