import * as T from 'three'
import { bench, dial, pierDecks, selector } from './layout.js'
import { warehouse, shed } from './structure.js'
import { ivy } from './architecture.js'

const pi = Math.PI,
  iron = 0x3c3030,
  oak = 0x834c3a,
  cream = 0xe1c3a2
const seaRock = new T.DodecahedronGeometry(1, 0)
const tyre = new T.TorusGeometry(0.39, 0.116, 8, 24)
const plank = [0xd0a07d, 0xd6a582, 0xb88b70, 0xcd9574, 0xbd8563, 0xca9776]
const cap = new T.CylinderGeometry(0.93, 1, 1, 9)

function buildings(k, arch) {
  const { box, add, iron: bar, beam, patch, local, random, shadow } = k
  // Open top storey of the ochre building. The outer wall faces the moorings.
  local(warehouse.x, warehouse.z)
  // Capped return behind the open upper storey, visible from the roof.
  box(1.62, 2.93, -2.07, 8.36, 6.84, 3.72, 0x974c33)
  box(1.62, 7.09, -2.65, 8.36, 1.54, 0.17, 0x643d2b)
  box(5.61, 7.08, -1.32, 0.22, 1.62, 2.71, 0xae6542)
  box(0, 3.11, 0, 11.62, 6.24, 0.42, 0xe28b52, null, 0.16)
  box(0, 0.23, 0.11, 11.67, 1.79, 0.51, 0x907769, null, 0.26)
  for (let j = 0; j < 6; j++) box((j - 2.5) * 1.94, 0.57, 0.36, 1.926, 0.99, 0.08, 0xa58c76, null, 0.1)
  box(0, 1.25, 0.18, 11.82, 0.27, 0.52, 0xe0bfa4)
  box(0, 6.19, 0.13, 11.63, 0.36, 0.59, cream)
  // Soft-edged diagonal shadow, from the covered passage beside the opening.
  const shade = k.texture(256, 192, (g) => {
    const grad = g.createLinearGradient(79, 125, 93, 112)
    grad.addColorStop(0, '#28192a99')
    grad.addColorStop(1, '#351e3200')
    g.fillStyle = grad
    g.fillRect(0, 0, 256, 192)
  })
  k.panel(shade, -1.26, 3.6, 0.457, 9, 6.85, false, true)
  for (const s of [-1, 1]) {
    box(0.34 + s * 0.498, 3.32, 0.22, 0.983, 2.61, 0.184, 0xc8956f)
    for (let j = 0; j < 12; j++) {
      const t = ((j + 0.5) * pi) / 12
      box(
        0.34 + s * 0.498 + 0.438 * Math.cos(t),
        4.27 + 0.438 * Math.sin(t),
        0.33,
        0.126,
        0.115,
        0.16,
        cream,
        [0, 0, t + pi / 2],
      )
    }
  }
  patch(1, 0.34, 3.82, 0.435, 2.36, 3.86)
  box(0.34, 1.96, 0.39, 2.29, 0.092, 0.23, cream)
  for (const x of [-5.51, -2.93, 5.5]) {
    box(x, 4.16, 0.15, 0.64, 8.23, 0.71, 0xdd8050, null, 0.27)
    box(x, 8.07, 0.35, 0.95, 0.23, 0.91, oak)
  }
  for (let j = 0; j < 21; j++) {
    const x = j * 0.52 - 5.2
    box(x, 7.99, -0.87, 0.143, 0.24, 3.53, oak, [0.18, 0, 0])
    for (let m = 0; m < 2; m++)
      beam([x + 0.254 * m, 8.52, -2.71], [x + 0.254 * m, 7.94, 1.12], 0.124, m ? 0xc66c36 : 0xd78045)
  }
  box(0, 8.07, -0.77, warehouse.width, 0.14, warehouse.length, 0x8f4728, [warehouse.pitch, 0, 0])
  box(0, 7.74, 1.02, 12.31, 0.23, 0.19, 0x8e4e2a)
  box(0, 7.65, 0.49, 11.38, 0.24, 0.28, oak)
  for (let j = 0; j < 8; j++)
    box(0, 7.63 - j * 0.072, -0.08 - j * 0.39, 11.76, 0.153, 0.156, j % 2 ? 0x74462b : 0x4a2714)
  for (const x of [-5.3, -2.61, 4.94]) {
    box(x, 7, 0.24, 0.26, 1.6, 0.27, oak)
    bar([x, 7.09, 0.265], [x + 0.52, 7.65, 0.27], 0.145, oak)
  }
  beam([-3.05, 0.38, 0.639], [-3.05, 8.1, 0.639], 0.044, 0x423c47)
  for (const y of [1.06, 2.82, 4.57, 6.14]) box(-3.05, y, 0.663, 0.22, 0.075, 0.054, iron)
  for (let i = 0; i < 34; i++)
    box(4.84 + random() * 0.83, 1.7 + random() * 3.78, 0.216, 0.18, 0.072, 0.012, 0xc3744b)
  ivy(k, -4.39, 6.28, 0.71, 2.13)
  // The quay wall returns along the narrow alley shown before the first bridge.
  local(11.03, 23.64, pi)
  box(0, 1.26, 0, 7.32, 3.96, 0.35, 0x8e462e)
  patch(7, 0, 1.62, 0.182, 7.31, 3.24)
  box(0, 3.31, 0.02, 7.56, 0.24, 0.47, 0x80422c)
  local(11.03, 23.64)
  box(0, 1.59, 0, 7.33, 0.16, 0.48, 0xbda58c)
  box(0, 0.51, 0.06, 7.33, 1.38, 0.36, 0x8b685b)
  for (const x of [-2.37]) {
    box(x, 1.57, 0.22, 0.34, 0.82, 0.39, iron)
    box(x, 1.51, 0.45, 0.26, 0.48, 0.09, 0xe2b26e)
  }
  // Boat shed. Local +X goes to the right when viewed from its approach.
  local(shed.x, shed.z, pi / 2)
  for (let j = -1; j <= 1; j++) {
    const x = j * 3.44
    local(shed.x, shed.z - x, pi / 2)
    arch(k, 1.382, 2.38, 1.52, 4.53, 3.44, 0.47, 0x985e3c)
    if (j >= 0) {
      box(0, 1.83, -0.4, 2.82, 3.79, 0.13, 0x281d24)
      for (let i = 0; i < 11; i++) {
        const u = (i - 5) * 0.249
        const h = 2.42 + Math.sqrt(2.04 - u * u)
        box(
          u,
          h * 0.5 + 0.155,
          -0.14,
          0.244,
          h - 0.31 + random() * 0.062,
          0.183,
          i % 3 ? 0x744739 : 0x63433c,
          null,
          0.33,
        )
      }
      patch(0, 0, 1.57, 0.005, 2.724, 2.4)
      for (const y of [0.72, 2.54]) {
        box(0, y, 0.142, 2.75, 0.143, 0.2, 0x593629, null, 0.32)
        box(-1.28, y, 0.236, 0.23, 0.125, 0.128, 0x292438)
      }
    } else {
      // Just the visible back wall and storage rack behind the open arch.
      box(0, 2.08, -1.31, 3.43, 4.47, 0.12, 0x2b1d1b)
      for (const s of [-1, 1]) box(1.61 * s, 2.084, -0.79, 0.53, 4.24, 1.05, 0x39261c)
      for (const y of [0.41, 1.18, 2.08, 2.88]) {
        box(0, y, -0.73, 3.36, 0.145, 1.06, 0x512d17)
        add(seaRock, 0, y + 0.231, -0.741, 1.54, 0.21, 0.26, y < 1 ? 0x904330 : 0x483027)
      }
      for (const x of [-1.1, 1.13]) box(x, 1.53, -0.37, 0.13, 3.63, 0.14, oak)
    }
  }
  local(shed.x, shed.z, pi / 2)
  box(0, 1.91, -1.66, 14.48, 5.34, 0.53, 0x794333)
  for (const side of [-1, 1]) box(7.11 * side, 1.94, -0.81, 0.26, 5.23, 1.63, 0x8f4830)
  box(7.28, 1.91, 1.82, 0.28, 5.26, 4.31, 0x7d4b39)
  box(5.86, 1.63, 1.981, 0.325, 5.41, 3.53, 0x604039)
  for (const s of [-1, 1]) {
    box(s * 6.19, 2.264, 0, 2.11, 4.53, 0.49, 0x9c6242)
    box(s * 6.19, 2.39, 0.249, 1.39, 2.58, 0.127, 0xbd906f)
    box(s * 6.19, 2.39, 0.325, 1.23, 2.44, 0.097, 0x673a2b)
    box(s * 6.19, 2.37, 0.385, 0.964, 2.161, 0.049, 0xac5938)
    for (let i = 0; i < 35; i++)
      box(s * (5.12 + random() * 0.4), 0.77 + random() * 2.53, 0.27, 0.152, 0.079, 0.012, 0x834932)
  }
  box(0, -0.59, 0.08, 14.49, 1.22, 0.67, 0x665552)
  for (let i = -4; i <= 4; i++) box(i * 1.61, -0.5, 0.413, 1.589, 0.97, 0.21, 0x82716d, null, 0.27)
  box(0, 4.58, 0.31, 14.72, 0.21, 0.57, 0xc09b86)
  for (let j = -22; j <= 22; j++) {
    const x = j * 0.317,
      h = 1.37 - Math.abs(x) * 0.192
    box(x, 4.6 + h / 2, 0.123, 0.3, h, 0.15, 0x77402d)
  }
  for (const s of [-1, 1]) {
    box(s * 3.66, 5.265, -0.51, 7.53, 0.18, 3.19, 0xb05b31, [0, 0, -s * 0.183])
    bar([0, 5.94, 0.84], [s * 7.33, 4.54, 0.84], 0.26, 0xc3997d)
    for (let j = 0; j < 13; j++)
      beam(
        [0, shed.ridge, 0.92 - j * 0.243],
        [s * shed.half, shed.ridge - shed.drop, 0.92 - j * 0.243],
        0.136,
        j % 2 ? 0xc67347 : 0xd9824c,
      )
  }
  const hood = new T.ConeGeometry(0.32, 0.31, 12, 1, true)
  for (const x of [-2.1, 4.68]) {
    beam([x, 3.89, 0.15], [x, 3.89, 1.23], 0.043, iron)
    beam([x, 3.89, 1.23], [x, 3.64, 1.23], 0.05, iron)
    add(hood, x, 3.6, 1.23, 1, 1, 1, 0xab643f)
    k.dot(x, 3.475, 1.23, 0.107, 0.149, 0xffe6bc)
  }
  ivy(k, 6.15, 4.51, 0.51, 1.45)
  local()
  shadow(-9.55, 0, 27.58, 3.22, 7.18)
}

function crossing(k) {
  const { box, add, beam, wire, iron: bar, random, pick, dot, shadow, local } = k
  local()
  function post(x, z, tilt = 0, y = 0.79) {
    const base = [x + Math.sin(tilt) * 2.1, -1.56, z]
    beam(base, [x, y, z], 0.161, 0x935b37)
    beam([base[0], -1.53, z], [x + Math.sin(tilt) * 1.37, -0.75, z], 0.166, 0x766040)
    add(cap, x, y, z, 0.158, 0.041, 0.158, 0xbd885e, [0, 0, tilt])
    add(cap, x, y + 0.021, z, 0.107, 0.01, 0.107, 0xd2a273, [0, 0, tilt])
  }
  function rail(x, z, u, v, y = 0.64) {
    post(x, z, (random() - 0.5) * 0.32, y + 0.19)
    post(u, v, (random() - 0.5) * 0.32, y + 0.19)
    bar([x, y, z], [u, y - 0.039, v], 0.139, 0xb87954)
    for (const [a, b] of [
      [x, z],
      [u, v],
    ])
      dot(a, y + 0.078, b, 0.044, 0.023, 0x726257)
  }
  // Endgrain, offset board ends and gaps expose the cross beams and tide pool.
  for (const [i, [x, z, w, d]] of pierDecks.entries()) {
    const alongZ = [0, 1, 2, 4, 6, 8].includes(i)
    const count = Math.ceil((alongZ ? d : w) / 0.396)
    const step = (alongZ ? d : w) / count
    const shade = i === 8 || i === 9 || i === 7
    const h = i === 9 ? -0.038 : i === 4 ? -0.046 : 0
    for (let j = 0; j < count; j++) {
      const t = j - (count - 1) * 0.5,
        sw = (random() - 0.5) * 0.099
      const level = h + (random() - 0.48) * 0.044 - (i === 1 ? 0.12 * Math.sin(j * 0.82) ** 2 : 0)
      const length = (alongZ ? w : d) + sw,
        wide = step - 0.012 - random() * 0.018 - (i === 1 && j % 2 ? 0.075 : 0)
      const xc = alongZ ? x + sw : x + step * t,
        zc = alongZ ? z + step * t : z + sw
      const rot = [(random() - 0.5) * 0.018, (random() - 0.5) * 0.012, (random() - 0.5) * 0.017]
      const paint = shade ? pick([0x805949, 0x82634b, 0x92665a, 0x795550]) : pick(plank)
      if (i === 3) {
        const gap = [5, 16, 17, 22].includes(j) ? 0.87 : 0.038
        const seam = sw * 22 + Math.sin(j * 1.34) * 2.7
        box(xc, -0.234, zc, wide + 0.015, 0.083, d - 0.1, 0x3e302d)
        for (const side of [-1, 1]) {
          const len = length / 2 - seam * side - gap * 0.5
          box(xc, level - 0.085, zc + seam + side * (len + gap) * 0.5, wide, 0.159, len, paint, rot, 0.2)
        }
      } else
        box(xc, level - 0.088, zc, alongZ ? length : wide, 0.151, alongZ ? wide : length, paint, rot, 0.19)
      if (j % 3 === 0)
        for (const side of [-1, 1])
          dot(
            xc + (alongZ ? side * 0.42 * w : 0),
            level - 0.003,
            zc + (alongZ ? 0 : side * 0.42 * d),
            0.018,
            0.006,
            0x493536,
          )
    }
    for (const s of [-1, 1]) {
      const a = alongZ ? x + s * w * 0.39 : x,
        b = alongZ ? z : z + s * d * 0.39
      box(a, h - 0.23, b, alongZ ? 0.207 : w, 0.244, alongZ ? d : 0.207, oak, null, 0.42)
      for (const t of [-1, 1])
        beam(
          [a + (alongZ ? 0 : w * 0.4 * t), -1.7, b + (alongZ ? d * 0.38 * t : 0)],
          [a + (alongZ ? 0 : w * 0.4 * t), -0.15, b + (alongZ ? d * 0.38 * t : 0)],
          0.153,
          oak,
        )
    }
  }
  rail(2.53, 24.18, 2.53, 26.25)
  rail(6.17, 24.18, 6.17, 26.72)
  rail(2.21, 28.87, 2.19, 31.89)
  rail(5.59, 27.17, 5.59, 32.14)
  rail(2.27, 32.09, 2.27, 34.25)
  rail(0.64, 38.74, 4.93, 38.74)
  rail(-4.02, 38.13, 0.63, 38.13)
  rail(-5.98, 34.41, -5.98, 37.82)
  rail(-3.96, 34, -3.96, 35.43)
  rail(-9.53, 34.02, -6.24, 34.02)
  rail(-6.81, 28.53, -2.52, 28.53)
  rail(-2.53, 28.53, 1.73, 28.53)
  rail(5.61, 31.56, 9.36, 31.56)
  rail(9.36, 31.56, 13.42, 31.56)
  for (const [x, z, a] of [
    [8.51, 32.85, 0.21],
    [12.086, 32.48, -0.093],
    [7.34, 40.44, -0.215],
    [10.64, 40.13, 0.11],
  ]) {
    box(x, 0.052, z, 0.18, 0.072, 2.61, 0xbd8563, [0, a, 0])
    shadow(x, 0.036, z, 0.57, 3.12)
  }
  rail(12.71, 42.18, 16.1, 42.18)
  post(-7.44, 27.51, -0.23, 1.12)
  post(-4.33, 28.64, 0.23, 0.58)
  wire([-7.44, 1.02, 27.51], [-4.33, 0.58, 28.64], 0.69)
  post(15.98, 31.53, 0.07, 0.7)
  wire([15.98, 0.72, 31.53], [15.21, 3.64, 26.7], 1.13)
  for (const [x, z, angle] of [
    [4.61, 38.95, 0],
    [-7.5, 27.42, pi / 2],
    [-6.48, 33.82, 0],
  ]) {
    add(tyre, x, 0.666, z, 0.94, 0.94, 0.94, 0xe26131, [0, angle, 0])
    for (let j = 0; j < 4; j++) {
      const t = pi / 4 + (j * pi) / 2
      add(
        new T.TorusGeometry(0.369, 0.112, 6, 6, 0.48),
        x,
        0.666,
        z,
        1,
        1,
        1,
        0xead1ae,
        new T.Quaternion().setFromEuler(new T.Euler(0, angle, t, 'YXZ')),
      )
    }
  }
  // The missing cross boards and a few propped up piles can be seen from the shed.
  for (const [x, z, dx, dz] of [
    [-3.47, 33.02, 0.41, 0.44],
    [-5.79, 31.42, -0.31, 0.12],
    [1.96, 30.54, 0.53, 0.12],
    [4.21, 30.82, 0.33, -0.38],
    [-3.31, 29.81, -0.24, 0.35],
    [-6.12, 29.96, 0.64, 0.11],
  ]) {
    beam([x, -1.53, z], [x + dx, 0.612, z + dz], 0.185, 0xa2754c)
    beam([x, -1.57, z], [x + dx * 0.39, -0.697, z + dz * 0.39], 0.194, 0x796045)
    dot(x + dx, 0.629, z + dz, 0.169, 0.032, 0xbc8d6a)
  }
  wire([-5.48, 0.49, 31.54], [-3.04, 0.43, 30.16], 0.632, 0.021)
  for (let i = 0; i < 8; i++)
    box(-2.7 + 0.17 * i, -0.83, 30.21, 0.156, 0.56, 0.76, 0x664c33, [0.17, 0.29, -0.14])
  for (let j = 0; j < 6; j++) {
    const x = -3.59 - 0.076 * j
    box(x, -0.103 * j, 32 - 0.433 * j, 1.77, 0.122, 0.366, plank[j], [0.114, 0.04, 0.056])
  }
  for (const s of [-1, 1]) bar([-3.65 + s * 0.7, -0.24, 32.3], [-3.98 + s * 0.7, -0.715, 29.65], 0.142, oak)
  // Ribbed metal repairs bridge the broken board ends.
  for (const [x, z, w, d, a] of [
    [4.87, 36.65, 1.42, 4.69, 0],
    [5.49, 34.96, 0.74, 1.88, 0.065],
    [4.33, 37.93, 0.63, 1.51, -0.24],
    [7.97, 32.64, 0.54, 1.45, 0.12],
    [7.71, 40.92, 0.52, 1.7, -0.2],
    [4.74, 35.76, 0.42, 1.67, 0.12],
    [5.31, 38.64, 0.54, 1.41, 0.14],
  ]) {
    local(x, z, a)
    const h = w > 1 ? 0.034 : z === 35.76 ? 0.105 : 0.071
    box(0, h, 0, w, 0.039, d, w > 1 ? 0x655863 : 0x9c8581)
    for (let j = 0; j < d / 0.087; j++)
      box(0, h + 0.025, j * 0.087 - d / 2, w, 0.022, 0.044, w > 1 ? 0x705f68 : 0xb3a3a1, [0.21, 0, 0])
  }
  local()
  for (const [x, z] of [
    [13.8, 31.9],
    [-8.01, 33.81],
  ]) {
    for (const d of [-0.199, 0.199]) beam([x + d, 0.01, z], [x, 0.54, z], 0.026, iron)
    beam([x, 0.01, z + 0.25], [x, 0.54, z], 0.026, iron)
    box(x, 0.799, z, 0.253, 0.419, 0.23, 0x372d2d)
    for (const s of [-1, 1])
      for (const t of [-1, 1]) box(x + s * 0.129, 0.8, z + t * 0.109, 0.052, 0.36, 0.047, iron)
    box(x - 0.04, 0.8, z, 0.254, 0.28, 0.251, 0xffde9d)
    for (const y of [0.598, 0.988]) box(x, y, z, 0.32, 0.072, 0.29, iron)
    box(x, 1.044, z, 0.139, 0.083, 0.136, iron)
    shadow(x, 0.044, z, 0.98, 0.84)
  }
}

function landing(k) {
  const { local, box, add, patch, iron: bar, beam, dot, shadow, random } = k
  local(bench[0], bench[1], -pi / 2)
  box(0, 0.914, 0, 3.89, 0.128, 1.31, 0x855531, null, 0.22)
  for (const x of [-1.81, 1.81]) for (const z of [-0.53, 0.53]) dot(x, 0.981, z, 0.026, 0.009, 0x453328)
  box(0, 0.882, 0.652, 3.87, 0.034, 0.034, 0xab775c)
  for (const x of [-1.82, 0.009, 1.812]) {
    box(x, 0.445, 0, 0.131, 0.846, 1.23, 0x4e382d)
    box(x, 0.071, 0, 0.178, 0.141, 1.34, iron)
    box(x, 0.38, 0, 0.084, 0.67, 1.25, 0x795842)
  }
  for (const [x, y, w, d] of [
    [0.31, 0.21, 0.46, 0.62],
    [0.73, 0.19, 0.33, 0.56],
    [0.42, 0.581, 0.5, 0.46],
    [1.339, 0.26, 0.71, 0.76],
    [-0.56, 0.24, 0.87, 0.71],
  ]) {
    box(x, y, 0.08, w, 0.351, d, 0x705031, null, 0.45)
    box(x, y + 0.156, 0.08, w + 0.032, 0.066, d + 0.023, 0x856a48)
    box(x, y + 0.104, d * 0.5 + 0.089, 0.071, 0.12, 0.033, 0x453324)
  }
  for (const x of [-1, 1]) {
    shadow(x, 0.048, 0, 3.8, 2.52)
    shadow(x, 0.039, 0, 4.1, 2.08)
  }
  box(0.962, 0.988, 0.138, 0.46, 0.014, 0.633, 0x795d47, [0, 0.292, 0])
  box(0.96, 1.002, 0.138, 0.393, 0.009, 0.54, 0xd2bdbb, [0, 0.292, 0])
  box(0.89, 1.011, -0.12, 0.138, 0.022, 0.064, 0x6b5657, [0, 0.292, 0])
  for (let i = 0; i < 14; i++) {
    const x = 0.639 + random() * 0.152,
      z = 0.389 + 0.126 * random()
    const a = random() * 3.9
    beam([x, 1, z], [x + Math.cos(a) * 0.099, 1.019, z + Math.sin(a) * 0.099], 0.015, 0xd59c54)
  }
  // Continuous folded cloth, with the hanging part UV mapped to the drape.
  const cloth = new T.PlaneGeometry(1, 1, 32, 34)
  const pos = cloth.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) + 0.5,
      v = 0.5 - pos.getY(i)
    const x = -0.953 + (u - 0.5) * 2.39 - 0.237 * v
    const drop = Math.max(0, v - 0.412) / 0.588
    const crease = Math.sin(x * 7 - v * 4) + 0.39 * Math.cos(x * 17 + v)
    pos.setXYZ(
      i,
      x + 0.078 * crease * (0.23 + v),
      1.034 - drop * 0.966 + 0.022 * crease + 0.11 * drop * (2 * u - 1) ** 2,
      -0.73 + 1.44 * Math.min(1, v / 0.412) + (0.27 - 0.14 * crease) * drop + 0.058 * Math.sin(3 * x),
    )
  }
  patch(3, 0, 0, 0, 1, 1, cloth)
  for (const x of [-1.91, -1.27, -0.65, -0.13]) dot(x, 1.085, 0.585, 0.024, 0.015, 0x59645b)
  dockCrates(k)
  // Fixed selector and impact monitor remain at the lip of the jetty.
  local(selector.x, selector.z, -pi / 2)
  box(0.015, 1.535, -0.102, 1.026, 2.983, 0.162, 0x806657)
  box(-0.61, 1.537, -0.079, 0.25, 3.016, 0.165, iron)
  box(-1.251, 1.532, -0.104, 0.136, 3.046, 0.157, iron)
  box(-0.383, 3.078, -0.063, 1.916, 0.113, 0.196, iron)
  box(-0.383, 0.085, -0.063, 1.916, 0.11, 0.181, iron)
  for (const s of [-1, 1])
    bar([-1.246, 1.51 + s * 0.28, -0.09], [-0.618, 1.512 + s * 1.371, -0.09], 0.12, iron)
  for (const h of [0.167, 2.985])
    for (const x of [-0.681, -0.542]) beam([x, h, -0.011], [x, h, 0.017], 0.029, 0xc2a37e)
  bar([0.214, 2.956, 0.01], [0.482, 2.816, 0.01], 0.052, iron)
  local(15.88, 36.38, -pi / 2)
  box(0, 1.88, -0.07, 1.082, 1.081, 0.128, iron)
  bar([-0.604, 1.65, -0.35], [-0.398, 1.65, -0.09], 0.085, iron)
  local(dial.x, dial.z, -pi / 2)
  box(0, 0.06, 0.686, 5.676, 0.135, 1.252, 0x564a4a)
  box(0, 0.139, 0.689, 5.26, 0.056, 0.758, 0x625153)
  for (const x of [-2.72, 2.72]) box(x, 0.16, 0.647, 0.269, 0.171, 1.305, iron)
  for (const sz of [-1, 1]) {
    box(sz * 0.159, 0.033, -22.85, 0.072, 0.166, 46.26, 0x736575)
    box(sz * 0.126, 0.122, -22.85, 0.037, 0.033, 46.26, 0x9b8891)
  }
  box(0, 0.021, -22.85, 0.301, 0.131, 46.26, 0x524350)
  box(0, 0.094, -22.85, 0.204, 0.018, 46.26, 0x8f7790)
  for (let j = 0; j < 13; j++) box(0, 0.102, -j * 3.6, 0.311, 0.022, 0.038, 0x352937)
  local()
}

function shallows(k) {
  const { box, add, beam, wire, dot, local, pick, random, shadow } = k
  local()
  // Pool ends in the rock sill, before the drop into open sky.
  box(-0.18, -1.274, 30.19, 21.28, 0.094, 14.65, 0x454431)
  box(10.23, -1.33, 28.09, 15.55, 0.16, 10.84, 0x565332)
  const water = k.texture(512, 384, (g, w, h) => {
    const tint = g.createLinearGradient(0, 0, w, h)
    tint.addColorStop(0, '#183037')
    tint.addColorStop(0.41, '#465244')
    tint.addColorStop(0.82, '#837455')
    tint.addColorStop(1, '#253b32')
    g.fillStyle = tint
    g.fillRect(0, 0, w, h)
    for (let i = 0; i < 570; i++) {
      g.fillStyle = pick(['#cbd1ac0d', '#d1daaa06', '#29293817', '#25333319'])
      g.beginPath()
      g.ellipse(random() * w, random() * h, 6 + random() * 37, 0.3 + random() * 4, random() * 0.54, 0, 2 * pi)
      g.fill()
    }
  })
  // Opaque water writes depth before the contact shadows. The two strips
  // meet along a shared edge instead of being sorted against one another.
  function pool(x, z, w, d) {
    const mesh = k.panel(water, x, -1.21, z, w, d, true, true)
    mesh.material.transparent = false
    mesh.material.depthWrite = true
  }
  pool(-0.18, 30.19, 20.87, 13.45)
  // Bed and flooded gaps continue under the broken ends of the ramps.
  box(0.19, -1.42, 38.95, 11.66, 0.21, 6.71, 0x3e513f)
  pool(0, 39.5, 11.6, 5.17)
  for (let i = 0; i < 21; i++)
    shadow(-9.57 + random() * 15, -1.192, 25.85 + random() * 9.1, 2 + random() * 4, 3.6)
  function bank(x, z, size) {
    const ht = random() * 0.42 - (z < 30 ? 0.54 : 0.33)
    const spin = [random() * 0.38, random() * pi, 0.09 + random() * 0.26]
    add(seaRock, x, -1.32 + ht, z, size, 1.51, size * 0.931, pick([0x51443d, 0x675242, 0x59494c]), spin)
    if (random() > 0.17)
      add(
        seaRock,
        x - 0.09,
        -0.884 + ht,
        z,
        size * 0.98,
        1.08,
        size * 0.94,
        pick([0x63613b, 0x5a6034, 0x54502a, 0x48472a]),
        spin,
      )
  }
  for (let j = 0; j < 33; j++) {
    const t = j / 32
    bank(6.82 + 9.64 * t, 24.11 + random() * 5.27, 1.25 + random() * 1.12)
    bank(-9.98 + 23.73 * t, (t < 0.24 ? 37.84 + t * 20 : 44.35) + random() * 1.48, 1.31 + random() * 1.13)
  }
  for (let j = 0; j < 18; j++) bank(8.05 + random() * 7.48, 19.76 + random() * 3.59, 1.55)
  for (let j = 0; j < 7; j++) bank(12.73 + 0.438 * j, 19.86 + random() * 0.62, 1.77)
  box(11.94, -1.49, 21.36, 9.81, 0.15, 5.02, 0x453431)
  box(-8.92, -1.28, 24.11, 3.68, 0.21, 3.83, 0x474032)
  for (let j = 0; j < 14; j++) bank(-9.64 + j * 1.12, 24.33 + random() * 0.91, 1.38)
  for (const [x, z] of [
    [15.21, 26.7],
    [-9.53, 35.57],
  ]) {
    for (let j = 0; j < 13; j++) dot(x, 0.15 + j * 0.279, z, 0.189, 0.281, j % 2 ? 0x9d3328 : 0xe8c5a4)
    dot(x, 3.717, z, 0.242, 0.067, iron)
    add(cap, x, 3.825, z, 0.181, 0.189, 0.181, 0x6f503c)
    dot(x, 3.96, z, 0.046, 0.243, iron)
  }
  for (const [x, z] of [
    [6.73, 30.06],
    [7.82, 29.44],
    [-3.37, 35.66],
  ])
    add(tyre, x, 0.369, z, 1.189, 1.189, 0.96, 0x393434, [1.38, 0.05, random()])
  // Half sunken boat, tethered kayak and a bicycle in the grass.
  add(seaRock, -6.23, -1.047, 26.48, 1.77, 0.561, 0.817, 0x7a553d, [0.013, 0.28, 0])
  beam([-7.15, -0.69, 26.12], [-5.04, -0.63, 25.78], 0.047, 0x9a7049)
  for (const x of [-5.91, -6.59]) beam([x, -1.01, 26.53], [x, 0.193, 26.49], 0.023, iron)
  for (let j = 0; j < 17; j++)
    beam(
      [-5 + random() * 2.2, -0.274, 33.97],
      [-4.97 + random() * 2.14, -0.53 - random() * 0.37, 33.95],
      0.018,
      0x5f592a,
    )
  local(10.35, 43.81, -0.21)
  for (const [y, c, w] of [
    [0.01, 0x9a4228, 0.627],
    [0.22, 0x619d86, 0.631],
    [0.379, 0x273a38, 0.386],
  ]) {
    add(seaRock, 0, y, 0, y > 0.3 ? 0.82 : 1.97, 0.222, w, c, [0, 0, 0.11])
  }
  beam([-1.65, 0.719, 1.17], [1.42, 0.06, -1.04], 0.04, oak)
  add(seaRock, 1.29, 0.121, -1, 0.552, 0.048, 0.128, 0x86573a, [0, 0.51, -0.14])
  local()
  beam([18.2, 0.43, 19.23], [18.2, 0.422, 22.76], 0.081, 0x91684f)
  wire([18.2, 0.422, 22.66], [18.21, -1.11, 22.67], 0, 0.018)
  add(seaRock, 18.21, -2.58, 22.67, 0.437, 1.66, 0.225, 0x963c28, [0.09, 0.25, 0])
  add(seaRock, 18.08, -2.57, 22.71, 0.371, 1.62, 0.218, 0x447963, [0.09, 0.25, 0])
  local(1.32, 41.21, -1.92)
  for (let i = 0; i < 9; i++) {
    const x = random() * 3.2 - 1.6
    add(seaRock, x, -0.92, -0.2 + random() * 0.96, 0.73, 0.93, 0.82, 0x52562f, [0.19, x, 0.25])
  }
  for (const s of [-1, 1]) {
    add(tyre, 0.577 * s, -0.17, 0, 0.92, 0.92, 0.5, 0x27232c)
    beam([s * 0.575, -0.18, 0], [0.01, 0.093, 0], 0.032, 0x874f44)
    beam([s * 0.575, -0.19, 0], [-0.07, -0.25, 0], 0.029, 0x664547)
  }
  beam([-0.58, -0.18, 0], [-0.396, 0.44, 0], 0.026, iron)
  beam([-0.393, 0.44, -0.19], [-0.393, 0.44, 0.19], 0.035, iron)
  box(0.217, 0.215, 0, 0.223, 0.068, 0.19, iron)
  local()
}
function islands(k) {
  const { add, random, beam, box, local } = k
  local()
  for (const [x, y, z, s] of [
    [34, -1.5, 33.98, 1.84],
    [41, -1.4, 34.86, 1.21],
    [30, 2.96, 56, 0.715],
    [38, -1, 60, 2.63],
    [26, -1.62, 58, 1.87],
    [20, -1.79, 60, 2.06],
    [52, -4.71, 34.28, 2.31],
    [87, 13, 44, 1.04],
    [86, 8, 20, 0.95],
  ]) {
    const shade = x < 53 ? 0x554348 : 0x878caa
    add(seaRock, x, y, z, s, s * 0.78, s * 0.98, shade, [0.31, 1.4, 0.44])
    for (let j = 0; j < 4; j++) {
      const a = j * 1.55,
        w = s * (0.05 + random() * 0.31)
      add(seaRock, x + s * Math.cos(a), y - s * random(), z + s * Math.sin(a), w, 0.97 * w, w, shade, [
        0.182,
        a,
        0.64,
      ])
    }
  }
  box(48, -0.89, 37.73, 6, 0.17, 0.21, 0x514951)
  beam([27, -0.64, 57], [27.15, 1.44, 57.35], 0.16, oak)
}
export function createJetty(k, arch) {
  buildings(k, arch)
  crossing(k)
  landing(k)
  shallows(k)
  islands(k)
}

function dockCrates({ local, shadow, patch, crate: { box, iron: bar } }) {
  // One stamped transport crate on the left and a stepped pair at the right.
  local(14.96, 33.31, -pi / 2)
  shadow(0, 0.031, 0, 3.65, 3.39)
  box(0, 0.91, 0, 1.86, 1.77, 1.55, 0xb67c50, null, 0.24)
  for (const s of [-1, 1]) {
    box(0, 0.821, s * 0.789, 1.792, 1.497, 0.038, 0x976947)
    for (const x of [-0.881, 0, 0.881]) box(x, 0.893, s * 0.827, 0.114, 1.74, 0.108, 0xb87954, null, 0.25)
    for (const h of [0.16, 1.731]) box(0, h, s * 0.799, 1.89, 0.142, 0.14, 0xc9986a)
    box(s * 0.922, 0.934, 0, 0.095, 1.677, 1.44, 0x9c6847)
    bar([s * 0.986, 0.165, 0.69], [s * 0.986, 1.71, -0.72], 0.076, 0xbf865f)
    box(s * 0.442, 1.835, 0, 0.094, 0.053, 1.62, 0xb87954)
  }
  patch(2, 0, 1.302, 0.885, 1.848, 1.041)
  for (const s of [-1, 1]) bar([0.032 * s, 0.163, 0.878], [0.39 * s, 0.781, 0.878], 0.078, 0xab805c)
  box(-0.823, 0.948, 1.024, 0.189, 1.954, 0.105, 0xb87954, [-0.14, 0, -0.13])
  for (const x of [-1, 1]) {
    box(x * 0.971, 0.916, 0, 0.057, 1.74, 0.081, 0xc59064)
    for (const z of [-0.744, 0.738]) box(x * 0.984, 0.916, z, 0.083, 1.76, 0.077, 0xcf9a6a)
    for (const y of [0.138, 1.706]) box(0.974 * x, y, 0, 0.094, 0.115, 1.551, 0xc5976c)
  }
  box(0.561, 1.866, 0.221, 0.421, 0.019, 1.18, 0xa88e81)
  local(11.92, 41.03, -pi / 2)
  shadow(0, 0.032, 0, 3.36, 3.72)
  box(0, 0.109, 0, 1.918, 0.17, 1.777, 0x533830)
  for (let i = -1; i <= 1; i++) box(0.62 * i, 0.052, 0.04, 0.137, 0.103, 1.864, iron)
  for (const [x, y, w, h] of [
    [-0.627, 0.558, 0.536, 0.788],
    [-0.545, 1.303, 0.65, 0.648],
    [0.123, 0.892, 1.065, 1.424],
    [0.839, 0.847, 0.489, 1.329],
  ]) {
    box(x, y, 0, w, h, 1.46, 0x9a663e, null, 0.37)
    for (const s of [-1, 1]) {
      box(x + s * (w / 2 - 0.04), y, 0.756, 0.077, h, 0.072, 0xb87954)
      box(x, y + s * (h / 2 - 0.04), 0.756, w, 0.074, 0.078, 0xc58e60)
    }
    if (w > 1) {
      box(x, y, 0.758, w, 0.067, 0.059, 0xc59a72)
      for (const s of [-1, 1])
        bar([x - w * 0.443, y, 0.78], [x + w * 0.43, y + s * h * 0.43, 0.78], 0.068, 0xce9b74)
    } else for (let j = 0; j < 3; j++) box(x, y + (j - 1) * 0.205, 0.749, w - 0.056, 0.17, 0.067, 0xb46d43)
  }
  for (let j = 0; j < 3; j++) box(-0.924, 1.368 + j * 0.146, 0.002, 0.054, 0.113, 1.486, 0xb16c43)
  box(0.872, 1.644, 0.02, 0.56, 0.069, 1.561, 0x726365)
  box(0.872, 0.95, 0.788, 0.54, 1.441, 0.051, 0x62575a)
  box(0.133, 1.685, 0, 0.93, 0.147, 1.233, 0x6c5447)
}
