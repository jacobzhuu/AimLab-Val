import * as T from 'three'
import { hall, pierDecks, yard, dial } from './layout.js'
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
function arcade(kit) {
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
  for (const s of [-1, 1]) box(s * 7.28, 4.58, 21.1, 0.48, 9.16, 5.43, clay)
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
  // Only the two facades seen from the dock, terminating at the doors.
  box(7.99, 4.25, 28.26, 0.48, 8.5, 9.61, clay, null, 0.37)
  box(7.99, -0.5, 28.26, 0.5, 1.2, 9.61, 0xb39979)
  box(7.69, 0.68, 28.26, 0.29, 1.36, 9.62, 0xafa18f)
  for (const z of [26.24, 27.57]) {
    box(7.66, 3.49, z, 0.15, 2.62, 1.21, pale)
    box(7.56, 3.49, z, 0.1, 2.3, 0.96, 0xb86a47)
  }
  for (const z of [25.36, 28.64]) {
    local(-8.56, z, pi / 2)
    arch(kit, 1.29, 2.19, 1.4, 4.81, 3.28, 0.48, 0xb66e44)
    for (let j = 0; j < 13; j++) {
      const x = (j - 6) * 0.2,
        h = 2.3 + Math.sqrt(1.91 - x * x)
      box(x, h / 2, -0.17, 0.195, h, 0.12, 0x825448)
    }
    for (const y of [0.52, 2.44]) box(0, y, -0.051, 2.6, 0.14, 0.12, metal)
  }
  local()
  box(-8.58, 2.31, 23.33, 0.5, 4.62, 0.92, clay)
  shadow(-7.85, 0, 27.05, 2.4, 5.91)
}

function docks(kit) {
  const { box, iron, beam, dot, add, wire, pick, random, local, texture, panel } = kit
  const finishes = [0xd6a078, 0xca926b, 0xb87954, 0xe8b58c, 0xc68858]
  const rock = new T.DodecahedronGeometry(1, 0)
  box(0, -1.33, 29.75, 19.6, 0.19, 12.5, 0x536662)
  for (let i = 0; i < 50; i++) {
    const x = (i % 2 ? 1 : -1) * (5.32 + random() * 3.21),
      z = 27.91 + random() * 10
    add(rock, x, -1.29, z, 1.65, 0.81 + random() * 0.43, 1.22, pick([0x747344, 0x5b543d, 0x797052]), [
      0,
      random() * 3,
      0,
    ])
  }
  for (const [i, [x, z, w, d]] of pierDecks.entries()) {
    const n = Math.ceil((i === 1 ? w : d) / 0.42)
    const run = (i === 1 ? w : d) / n
    const y = i === 1 ? -0.015 : 0
    for (let j = 0; j < n; j++) {
      const off = run * (j + 0.5 - n / 2)
      box(
        x + (i === 1 ? off : 0),
        y - 0.071,
        z + (i === 1 ? 0 : off),
        i === 1 ? run - 0.019 : w + 0.12 * random(),
        0.14,
        i === 1 ? d : run - 0.019,
        pick(finishes),
        [0, (random() - 0.5) * 0.012, 0],
      )
    }
    for (const s of [-1, 1]) {
      box(x + s * w * 0.41, -0.27, z, 0.24, 0.27, d, 0x834c3a)
      for (const t of [-1, 1])
        if (z + t * (d / 2 - 0.1) > yard.quay + 0.45)
          dot(x + s * (w / 2 - 0.09), -0.33, z + t * (d / 2 - 0.1), 0.173, 2.36, rail)
    }
  }
  for (const s of [-1, 1]) {
    for (let j = 0; j < 4; j++) {
      dot(4.26 * s, -0.42, 28.48 + j * 2.56, 0.16, 2.52, rail)
      if (j !== 3) box(4.26 * s, 0.61, 29.76 + j * 2.56, 0.15, 0.15, 2.63, rail)
    }
    for (let j = 0; j < 11; j++)
      dot(5.78 * s, 0.14 + j * 0.26, 34.23, 0.152, 0.264, j % 2 ? 0xb64033 : 0xffd9a9)
    wire([5.78 * s, 2.41, 34.23], [4.26 * s, 0.71, 36.13], 0.65)
    const life = new T.TorusGeometry(0.391, 0.105, 6, 24)
    add(life, s * 4.14, 0.64, 29.94, 1, 1, 1, 0xf67a38, [0, pi / 2, 0])
    for (const h of [0.24, 1.04]) box(s * 4.14, h, 29.94, 0.18, 0.192, 0.24, 0xffecd6)
  }
  for (const x of [-2, 0, 2]) kit.shadow(x, 0, 32.13, 3.87, 2.56)
  for (const side of [-1, 1]) {
    const x = side * 3.4
    kit.shadow(x, 0, 32.1, 3.38, 3.4)
    const y = 1.15
    box(side * 4.05, y, 30.61, 0.17, 1.03, 0.15, metal)
    box(side * 4.05, y + 0.29, 30.61, 0.23, 0.45, 0.24, 0xffddac)
    box(side * 4.05, y + 0.55, 30.61, 0.34, 0.09, 0.32, metal)
  }
  box(0, 0.918, 32.19, 4.32, 0.14, 1.32, rail)
  box(-0.61, 1, 32.04, 0.62, 0.015, 0.45, 0xd6bbb3, [0, 0.25, 0])
  for (let i = 0; i < 8; i++)
    box(-0.24 + random() * 0.26, 1.013, 31.59 + random() * 0.22, 0.103, 0.053, 0.036, 0xdfae5a, [
      0,
      random() * 3,
      0,
    ])
  box(-2.59, 1.38, dial.z + 0.18, 1.33, 2.36, 0.17, metal)
  box(-2.58, 1.38, dial.z + 0.069, 1.19, 2.18, 0.077, 0xaf9488)
  for (const x of [1.69, 3.03]) box(x, 1.57, 33.61, 0.085, 3.18, 0.09, metal)
  iron([3.03, 2.12, 33.61], [2.41, 3.13, 33.61], 0.095, metal)
  box(2.35, 3.11, 33.59, 1.61, 0.13, 0.18, metal)
  const repeat = texture(256, 256, (g) => {
    g.fillStyle = '#473635'
    g.fillRect(0, 0, 256, 256)
    for (let j = 1; j < 6; j++) {
      g.strokeStyle = '#a58b76'
      g.lineWidth = 4
      g.beginPath()
      g.arc(128, 128, j * 23, 0, pi * 2)
      g.stroke()
    }
  })
  local(1.35, dial.z - 0.31, pi)
  box(0, 1.57, 0, 1.02, 1.02, 0.1, metal)
  panel(repeat, 0, 1.57, 0.06, 1, 1, false, true)
  local()
  for (const x of [-1.94, 0, 1.94]) box(x, 0.46, 32.19, 0.16, 0.95, 0.92, metal)
  for (let i = 0; i < 7; i++) box(-1.64 + 0.51 * i, 0.342, 32.16, 0.48, 0.684, 0.69, 0x94734d)
  // Fold a cloth mesh over the left end of the table.
  const cloth = new T.PlaneGeometry(2.06, 2.6, 18, 22)
  const pos = cloth.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      t = pos.getY(i) + 1.3
    pos.setXYZ(
      i,
      x,
      1.069 - Math.max(0, t - 1.34) * 0.786 + 0.027 * Math.sin(x * 8 + t),
      0.74 - Math.min(t, 1.4) - 0.42 * Math.max(0, t - 1.4) + 0.061 * Math.sin(x * 7 + t),
    )
  }
  cloth.computeVertexNormals()
  add(cloth, 1.11, 0, 32.16, 1, 1, 1, 0x718753)
  const plate = texture(288, 832, (g) => {
    g.fillStyle = '#ae8978'
    g.fillRect(0, 0, 288, 832)
    g.font = '30px sans-serif'
    g.fillStyle = g.strokeStyle = '#fff3de'
    for (const [j, t] of ['5 米', '10 米', '20 米', '30 米', '50 米', '清除', '机器人'].entries()) {
      g.strokeRect(24, 34 + j * 111, 71, 71)
      g.fillText(t, 133, 83 + j * 111)
    }
  })
  local(2.36, 33.57, pi)
  box(0, 1.51, 0, 1.12, 3, 0.13, metal)
  panel(plate, 0, 1.51, 0.08, 0.97, 2.89, false, true)
  local()
  const target = new T.CylinderGeometry(1, 1, 0.12, 24)
  function suspended(x, y, z) {
    box(x, y, z, 1.31, 1.29, 0.18, metal)
    add(target, x, y, z - 0.113, 0.622, 1, 0.622, 0x97857c, [pi / 2, 0, 0])
    add(target, x, y, z - 0.142, 0.421, 1, 0.421, 0x534845, [pi / 2, 0, 0])
    beam([x, y + 0.5, z], [x, y + 1.18, z], 0.055, metal)
    box(x, y + 1.08, z, 0.65, 0.31, 0.476, 0x826445)
    for (const s of [-1, 1])
      iron([x + s * 0.22, y + 1, z], [x + s * 1.18, y + 1.54, z - 0.03], 0.091, 0xbba06b)
  }
  for (const s of [-1, 1]) suspended(s * 6.43, 3.08, dial.z + 3.37)
  for (let j = 0; j < 29; j++) {
    const x = (random() - 0.5) * 95,
      z = 44 + random() * 33,
      k = 0.21 + random() ** 4 * 2.67
    add(rock, x, random() * 21 - 10, z, k, k * 0.69, k * 0.8, z > 60 ? 0x97a1bf : 0x686580, [
      random(),
      random(),
      random(),
    ])
  }
}
export function createTerrace(kit) {
  arcade(kit)
  docks(kit)
  kit.local()
}
