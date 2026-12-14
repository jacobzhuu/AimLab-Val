import * as T from 'three'
import { createJetty } from './jetty.js'
import { hall, yard } from './layout.js'
import { ivy } from './architecture.js'

const pale = 0xe1c3a2,
  clay = 0xe18c53,
  metal = 0x483c37,
  rail = 0xc18960
const pi = Math.PI

// One continuous spandrel and a stepped stone reveal, with a genuine opening.
// The local arch is centred on x=0 and springs from the top of the jambs.
function arch({ add, box }, radius, spring, rise, top, width, depth, color) {
  const curve = (r, h, t) => [r * Math.cos(t), spring + h * Math.sin(t)]
  const wall = new T.Shape()
  wall.moveTo(-width / 2, 0)
  wall.lineTo(-radius, 0)
  for (let i = 0; i <= 32; i++) wall.lineTo(...curve(radius, rise, pi - (i * pi) / 32))
  wall.lineTo(radius, 0)
  wall.lineTo(width / 2, 0)
  wall.lineTo(width / 2, top)
  wall.lineTo(-width / 2, top)
  const extrude = (shape, d) =>
    add(new T.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false }), 0, 0, -d / 2, 1, 1, 1, color)
  extrude(wall, depth)
  const trim = radius > 3 ? 0.38 : 0.19
  const molding = new T.Shape()
  for (let i = 0; i <= 32; i++) {
    const p = curve(radius, rise, (i * pi) / 32)
    if (i === 0) molding.moveTo(...p)
    else molding.lineTo(...p)
  }
  for (let i = 32; i >= 0; i--) molding.lineTo(...curve(radius + trim, rise + trim, (i * pi) / 32))
  color = pale
  extrude(molding, depth + 0.29)
  for (const s of [-1, 1]) {
    box(s * (radius + trim / 2), spring / 2, 0, trim, spring, depth + 0.29, pale, null, 0.33)
    box(s * (radius + trim / 2), spring, 0, trim + 0.29, 0.29, depth + 0.45, pale)
    box(s * (radius + trim / 2), 0.26, 0, trim + 0.19, 0.52, depth + 0.4, 0xc2a589)
  }
}
export function createArcade(kit) {
  const { box, local, wire, iron, random, shadow } = kit
  const { mouth, wall, gate, quay, radius } = yard
  const { rear } = hall
  const stucco = 0x9c7656
  local(0, rear + 0.27)
  arch(kit, mouth, 3.63, 3.62, 11.85, 21, 0.54, stucco)
  for (const s of [-1, 1]) {
    box(15.82 * s, 5.68, 0.81, 10.72, 11.46, 0.51, 0x765238, null, 0.46)
    box(10.16 * s, 5.45, -0.51, 0.85, 10.9, 0.86, 0x745039)
    box(10.16 * s, 7.97, -0.91, 1.12, 0.52, 0.33, metal)
  }
  box(0, 8.32, -0.38, 20.5, 0.72, 0.54, 0x745039)
  // Short barrel vault between the hall and the broken terracotta wall.
  local(0, (wall + rear) / 2)
  const span = wall - rear
  for (let i = 0; i < 24; i++) {
    const t = ((i + 0.5) * pi) / 24
    const x = mouth * Math.cos(t),
      y = 3.64 + 3.72 * Math.sin(t)
    const angle = Math.atan2(-3.72 * Math.cos(t), mouth * Math.sin(t))
    const w = (Math.hypot(mouth * Math.sin(t), 3.72 * Math.cos(t)) * pi) / 24
    box(x, y, 0, w + 0.046, 0.19, span, i % 2 ? 0xb49878 : 0xb39677, [0, 0, angle])
  }
  box(0, -0.163, 0, 12.71, 0.3, span + 0.12, 0x8a7369)
  for (const s of [-1, 1]) {
    local(s * 6.37, (wall + rear) / 2, (-s * pi) / 2)
    arch(kit, 1.46, 1.98, 1.36, 5.2, span, 0.36, stucco)
    box(0, 1.86, -0.62, 4.9, 3.82, 0.18, s === -1 ? 0x263234 : 0xab5230)
    if (s < 0) {
      for (let j = 0; j < 5; j++)
        box(-0.76 + j * 0.38, 1.49 + (j % 2) * 0.28, -0.502, 0.33, 0.26, 0.047, 0x68757a)
      box(0, 0.83, -0.25, 1.97, 0.117, 0.51, 0x4f4740)
    } else {
      for (let j = 0; j < 3; j++) wire([-1.33, 1.67 + j * 0.31, -0.46], [1.34, 1.92 + j * 0.37, -0.46], 0.47)
      for (let i = -1; i <= 1; i++) {
        box(i * 0.89, 0.33, 0.12, 0.873, 0.65, 0.84, metal)
        box(i * 0.89, 0.61, 0.12, 0.87, 0.077, 0.85, 0x353134)
      }
    }
  }
  local(0, wall)
  // Broken segment of the original inner arcade. The upper reveal remains
  // visible through the roof, with bricks framing the two ragged edges.
  const elevated = {
    ...kit,
    box: (x, h, ...args) => box(x, h + 2.75, ...args),
    add: (g, x, h, ...args) => kit.add(g, x, h + 2.75, ...args),
  }
  arch(elevated, 2.81, 0.52, 2.55, 4.83, 12.76, 0.51, 0xb99a77)
  for (const s of [-1, 1]) {
    box(s * 4.13, 6.83, 0, 4.36, 2.85, 0.55, 0x9e8367)
    for (let k = 0; k < 3; k++) box(s * (4.42 + k * 0.38), 2.62 - k * 0.139, 0, 0.53, 0.32, 0.54, 0xcb7446)
  }
  // Rubble remains at each end. The centre stays clear to the quay.
  for (const s of [-1, 1]) {
    for (let j = 0; j < 13; j++) {
      const n = j < 2 ? 5 : j > 9 ? j - 8 : j % 4 === 2 ? 2 : 1
      for (let k = 0; k < n; k++) {
        const x = s * (6.23 - k * 0.48 - (j % 2) * 0.19)
        box(
          x,
          0.126 + j * 0.248,
          0,
          0.486,
          0.238,
          0.43 + random() * 0.23,
          j % 3 ? 0xd67b4d : 0xbe6340,
          [0, random() * 0.085, 0],
          0.17,
        )
      }
    }
    for (let j = 0; j < 11; j++)
      box(s * (4.33 + random() * 1.58), 0.11, random() * 0.91, 0.39, 0.22, 0.2, 0xc16942, [
        random() * 0.35,
        random() * 3,
        0,
      ])
  }
  for (const s of [-1, 1]) box(s * 4.61, 2.89, 0, 3.22, 0.16, 0.63, pale)
  for (const s of [-1, 1]) {
    box(s * 4.98, 5.28, 0, 2.86, 2.02, 0.52, 0xac8b6f)
    iron([s * 2.99, 4.32, 0], [s * 1.38, 6.28, 0], 0.31, pale)
  }
  box(0, 6.99, 0, 6.06, 0.41, 0.64, pale)
  local()
  box(0, -0.16, (wall + quay) / 2, 14.7, 0.32, quay - wall + 0.12, 0xc49172)
  for (let j = 0; j < 6; j++) box(0, 0.003, wall + j * 0.84, 14.42, 0.006, 0.018, 0x936854)
  box(-7.28, 4.58, 21.1, 0.48, 9.16, 5.43, clay)
  box(-7.22, -0.73, 21.69, 0.64, 1.51, 5.67, 0x6e5141)
  local(7.28, 21.12, -pi / 2)
  arch(kit, 1.72, 2.16, 1.82, 4.76, 5.07, 0.49, clay)
  box(0, 4.74, 0, 5.12, 0.24, 0.62, pale)
  for (const side of [-1, 1]) {
    const x = side * 2.12
    box(x, 1.64, 0.294, 0.71, 3.24, 0.073, 0x786b52)
    for (let j = 0; j < 6; j++) box(x + (j - 2.5) * 0.13, 1.73, 0.36, 0.032, 3.37 - j * 0.041, 0.04, 0x709481)
    for (const y of [0.39, 0.93, 1.48, 2.19, 2.67, 3.16]) box(x, y, 0.366, 0.736, 0.076, 0.063, 0x759482)
    box(x, 1.65, 0.346, 0.73, 1.633, 0.048, 0x819b80)
  }
  for (let i = 0; i < 9; i++) box((i - 4) * 0.385, -0.056, -0.897, 0.365, 0.118, 1.87, 0xac7952)
  for (const h of [0.37, 0.59, 0.8]) box(0, h, -1.713, 3.46, 0.082, 0.073, metal)
  for (const x of [-1.61, 0, 1.61]) box(x, 0.41, -1.71, 0.088, 0.82, 0.086, metal)
  ivy(kit, 1.71, 4.71, 0.571, 2.21)
  local(gate, quay, pi)
  arch(kit, radius, 2.25, 1.92, 4.69, 6.13, 0.54, clay)
  box(7.61, 2.345, 0, 9.1, 4.69, 0.54, clay, null, 0.17)
  box(4.52, 4.72, 0, 15.17, 0.24, 0.68, pale)
  for (const s of [-1, 1]) {
    box(s * (radius + 0.54), 1.77, 0.31, 0.97, 3.51, 0.101, 0x83a28f, null, 0.48)
    for (let k = 0; k < 8; k++) {
      const angle = ((k + 0.5) * pi) / 16
      const dx = 0.98 * Math.sin(angle),
        y = 3.04 + 0.98 * Math.cos(angle)
      box(s * (radius + dx), y, 0.398, 0.213, 0.063, 0.078, 0xb1c7ab, [0, 0, -s * angle])
    }
    for (let j = 0; j < 6; j++) {
      const dx = 0.16 + j * 0.167
      const h = 2.91 + Math.sqrt(1.24 - dx * dx)
      box(s * (radius + dx), h / 2, 0.39, 0.032, h, 0.041, 0x76a28d)
    }
    for (let j = 0; j < 5; j++)
      box(s * 2.53, 0.39 + j * 0.714, 0.396, 0.9, j % 2 ? 0.098 : 0.26, 0.066, 0x84b09d)
  }
  box(6.25, 1.18, 0.33, 2.27, 1.67, 0.14, 0x65786d)
  box(7.21, 0.14, 0.32, 8.38, 0.28, 0.2, 0x987053)
  for (const i of [0, 1, 2])
    box(3.46 + 0.3 * i, 0.88 - 0.14 * i, 0.46, 0.26, 1.89 - 0.28 * i, 0.11, rail, [0.11, 0, 0.13 - 0.069 * i])
  for (let j = 0; j < 11; j++)
    box(5.5 + random() * 1.51, 0.65 + random(), 0.419, 0.156, 0.187, 0.015, 0xffcb8a, [0, 0, 0.34 * random()])
  local()
  for (const x of [-5.31, -1.44, 2.43, 6.3]) {
    local(x, quay + 0.05)
    // Elevate the arch onto the continuous cornice.
    const elevated = {
      ...kit,
      box: (x, h, ...args) => box(x, h + 4.79, ...args),
      add: (g, x, h, ...args) => kit.add(g, x, h + 4.79, ...args),
    }
    arch(elevated, 1.51, 1.19, 1.53, 3.32, 3.87, 0.41, clay)
  }
  local()
  for (const x of [1.93, 2.36, 6.38, -4.76]) ivy(kit, x, 4.87, quay - 0.5, 2.6)
  ivy(kit, 1.18, 7.34, wall - 0.43, 1.93)
}

export function createTerrace(kit) {
  createJetty(kit, arch)
  kit.local()
}
