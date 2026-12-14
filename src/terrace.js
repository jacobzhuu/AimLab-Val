import * as T from 'three'
import { platforms, stairs as a, yard } from './layout.js'

const { PI, sin, cos } = Math
const cream = 0xf1d6a9,
  clay = 0xca744b,
  ochre = 0xe49952,
  chestnut = 0x834c3a,
  wood = 0xc68858,
  steel = 0x3b484e,
  sea = 0x347979

export function createStair({ box, rail, iron, shadow, pylon, plank }) {
  const half = a.height / 2
  const flat = (a.start + a.landing) / 2
  const span = a.end - a.start,
    width = a.split - a.back
  box(flat, half / 2, a.split, a.start - a.landing, half, width * 2, 0xc6a583, null, 0.42)
  box(flat, half * 0.5, a.front + 0.015, a.start - a.landing - 0.18, half - 0.11, 0.04, 0xd2b699, null, 0.48)
  for (let j = 0; j < a.steps; j++) {
    const x = a.start + ((j + 0.5) * span) / a.steps
    const h = half * (1 - (j + 0.5) / a.steps)
    box(x, h / 2 - 0.038, a.front - 0.081, span / a.steps, h, 0.146, 0xb69776, null, 0.42)
  }
  iron([a.start, half, a.front], [a.end, 0, a.front], 0.137, 0xd6ba95)
  box(flat, half - 0.04, a.split, a.start - a.landing + 0.09, 0.08, width * 2 + 0.1, wood)
  for (const z of [a.front, a.back]) rail([a.landing, half, z], [a.start, half, z])
  rail([a.landing, half, a.front], [a.landing, half, a.back])
  for (const turn of [1, -1]) {
    const z = a.split + (turn * width) / 2
    for (let j = 0; j < a.steps; j++) {
      const rise = half / a.steps,
        run = span / a.steps
      const y = half - turn * (j + 0.5) * rise
      const x = a.start + (j + 0.5) * run
      box(x, y - 0.12, z, run, rise + 0.02, width, chestnut)
      box(x, y - 0.03, z, run + 0.028, 0.06, width + 0.06, plank())
      box(x + turn * run * 0.455, y + 0.003, z, 0.025, 0.01, width - 0.1, 0xf5bb6b)
    }
    for (const side of [-1, 1]) {
      const edge = z + (side * width) / 2
      iron([a.start, half - 0.13, edge], [a.end, half - turn * half - 0.13, edge], 0.24, wood)
      iron([a.start, half - 0.31, edge], [a.end, half - turn * half - 0.31, edge], 0.065, steel)
      if (turn < 0 || side > 0) rail([a.start, half, edge], [a.end, half - turn * half, edge])
    }
  }
  // The gallery doubles as a roof above the approach to the lower steps.
  const cx = (a.end + a.wall) / 2,
    cz = (a.back + a.balcony) / 2
  const w = a.wall - a.end,
    d = a.balcony - a.back
  box(cx, a.height - 0.18, cz, w, 0.22, d, chestnut)
  for (let i = 0; i < 34; i++) {
    box(cx, a.height - 0.041, a.back + (d * (i + 0.5)) / 34, w, 0.081, d / 34 - 0.008, plank())
  }
  box(a.end, a.height - 0.19, cz, 0.16, 0.32, d, steel)
  box(a.end - 0.09, a.height - 0.06, cz, 0.035, 0.085, d, ochre)
  for (const z of [-1.83, 1.29, 4.91]) {
    pylon(15.22, 0, z, 0.32, a.height - 0.18, 0.32, chestnut)
    iron([15.22, 3, z], [16.31, a.height - 0.28, z], 0.18, chestnut)
    box(cx, a.height - 0.38, z, w, 0.24, 0.2, steel)
  }
  createGallery({ box, iron })
  rail([a.end, a.height, a.balcony], [a.wall, a.height, a.balcony])
  rail([a.end, a.height, a.back], [a.wall, a.height, a.back])
  box(a.end + 0.08, 1.51, a.split - width * 0.46, 0.1, 3.02, width, 0xac7952, null, 0.44)
  for (const z of [-1.6, 2.1]) shadow(cx, 0, z, 7.2, 9)
  shadow(12, 0, a.front, 7.4, 2.36)
  // Faded metal guide bars lead into the first turn.
  for (let i = 0; i < 3; i++) {
    const z = -1.48 + i * 0.49
    for (const side of [-1, 1])
      iron([16.23, 0.018, z], [16.23 + side * 0.43, 0.018, z + 0.22], 0.045, ochre)
  }
}

// A plastered loft above the storage bays, carried by the same uprights as
// the walkable deck. The rear stair entrance and the windows are open.
function createGallery({ box, iron }) {
  const x = a.end
  const z = (a.split + a.balcony) / 2
  const span = a.balcony - a.split
  const plaster = 0xc6b095,
    edge = 0x938172,
    frame = 0x584938
  const sill = a.height + 1.05
  const head = sill + 1.31
  box(x, a.height + 0.49, z, 0.17, 1.12, span, plaster, null, 0.25)
  box(x, head + 0.51, z, 0.17, 1.02, span, plaster, null, 0.23)
  box(x - 0.1, a.height - 0.24, z, 0.25, 0.43, span, edge)
  box(x - 0.15, a.height - 0.01, z, 0.21, 0.08, span, 0xc2ad99)
  box(x - 0.12, a.height - 0.5, z, 0.27, 0.1, span, 0x53483e)
  box(x - 0.1, head + 0.86, z, 0.23, 0.31, span, 0x827160)
  const pane = 0.71,
    half = 2 * pane
  for (const side of [-1, 1]) {
    const center = z + side * 2.16
    for (const sign of [-1, 1]) {
      const gap = (side === sign ? span / 2 - 2.16 : 2.16) - half
      box(x, (sill + head) / 2, center + sign * (half + gap / 2), 0.17, head - sill, gap, plaster)
      box(x - 0.083, sign > 0 ? head : sill, center, 0.17, 0.11, 2 * half + 0.14, frame)
    }
    for (let i = -2; i <= 2; i++) {
      const strip = center + i * pane
      box(x - 0.056, (sill + head) / 2, strip, 0.129, 1.32, Math.abs(i) === 2 ? 0.118 : 0.062, frame)
      if (i < 2) box(x - 0.026, sill + 0.69, strip + pane / 2, 0.07, 0.045, pane, 0x51443b)
    }
  }
  for (const edgeZ of [a.split, a.balcony]) {
    box(x - 0.06, a.height + 1.52, edgeZ, 0.22, 3.95, 0.145, 0x907356)
    box(x - 0.08, a.height + 3.59, edgeZ, 0.27, 0.28, 0.44, 0x625143)
  }
  // Keep the concrete footings and diagonal braces on the existing posts.
  for (const p of [-1.83, 1.29, 4.91]) {
    box(15.22, 0.33, p, 0.45, 0.66, 0.45, 0x57483d, null, 0.37)
    iron([15.22, 3, p], [15.22, a.height - 0.45, p - 0.81], 0.15, frame)
    box(15.22, 3.77, p, 0.39, 0.22, 0.393, 0x463c35)
  }
}

export function createTerrace({ box, dot, add, plank, pick, random, shadow, panel, texture }) {
  const { wall, half, back } = yard
  const zMid = (wall + back) / 2
  box(0, -0.44, zMid, half * 2 + 1.1, 0.78, back - wall + 1, 0x97755c)
  for (let j = 0; j < 9; j++) {
    for (let i = -6; i <= 6; i++) {
      box(
        i * 1.7,
        -0.079,
        wall + (j + 0.5) * 1.61,
        1.686,
        0.158,
        1.596,
        pick([0xd6bb96, 0xd0ae8b, 0xe2bea0, 0xd8b497, 0xcba98c]),
      )
    }
  }

  // Sweeping stone parapets frame the distant coastal town.
  for (const side of [-1, 1]) {
    box(side * (half + 0.21), 0.56, zMid, 0.45, 1.14, back - wall + 0.46, cream, null, 0.25)
    box(side * (half + 0.21), 1.12, zMid, 0.58, 0.13, back - wall + 0.46, clay)
    for (const x of [3.58, 10.54]) {
      box(side * x, 3.86, 18.62, 0.46, 7.73, 0.5, 0xc9a482, null, 0.34)
      box(side * x, 0.74, 18.71, 0.61, 1.49, 0.56, 0x978778)
    }
    for (let j = 0; j < 3; j++) {
      const x = side * (5.19 + j * 1.75)
      box(x, 4.46, 18.66, 1.24, 2.32, 0.18, 0x503937)
      for (const s of [-1, 1]) {
        box(x + s * 0.29, 4.45, 18.77, 0.53, 2.28, 0.11, sea)
        for (let k = 0; k < 10; k++)
          box(x + s * 0.29, 3.5 + k * 0.2, 18.86, 0.45, 0.14, 0.12, 0x467777, [0.31, 0, 0])
      }
      box(x, 3.23, 18.83, 1.54, 0.18, 0.6, cream)
    }
    for (let j = 0; j < 6; j++) {
      const x = side * (half + 0.22),
        z = wall + ((back - wall) * j) / 5
      box(x, 0.78, z, 0.65, 1.56, 0.66, 0xe0c09a)
      box(x, 1.58, z, 0.73, 0.13, 0.74, clay)
      shadow(x, 0, z, 2.24, 2.46)
    }
  }
  box(0, 0.52, back + 0.24, 2 * half + 0.5, 1.08, 0.51, cream, null, 0.29)
  box(0, 1.11, back + 0.24, 2 * half + 0.56, 0.17, 0.63, clay)
  for (let j = 0; j < 5; j++) box(0, 9.5 + j * 0.21, 18.62, 37, 0.15, 1.39 - j * 0.25, clay)
  box(0, 5.56, 18.83, 7.69, 0.15, 1.13, clay, [0.19, 0, 0])

  // Planked exercise platforms with numbered inlays and wind ribbons.
  for (const [i, [x, z, w, d, h]] of platforms.entries()) {
    box(x, h / 2 - 0.058, z, w - 0.07, h - 0.116, d - 0.07, sea, null, 0.61)
    box(x, h - 0.21, z, w, 0.091, d, cream)
    for (const side of [-1, 1])
      for (const edge of [-1, 1])
        box(x + side * (w / 2 - 0.09), h / 2 - 0.06, z + edge * (d / 2 - 0.09), 0.18, h - 0.12, 0.18, steel)
    for (let k = 0; k < 10; k++)
      box(x, h - 0.06, z - d / 2 + ((k + 0.5) * d) / 10, w, 0.12, d / 10 - 0.012, plank())
    const badge = texture(128, 128, (g) => {
      g.strokeStyle = g.fillStyle = '#fff4ccec'
      g.lineWidth = 7
      g.beginPath()
      g.arc(64, 64, 59, 0, 2 * PI)
      g.stroke()
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.font = 'bold 80px "Barlow Condensed", sans-serif'
      g.fillText(i + 1, 64, 68)
    })
    panel(badge, x, h + 0.009, z, 0.8, 0.8, true, true).rotateZ(PI)
    shadow(x, 0, z, w * 2.02, d * 2.02)
  }
  for (const [x, z, h] of [
    [-4.2, 20.7, 0.52],
    [-1.38, 28.4, 2.18],
    [6.35, 24.34, 3.88],
  ]) {
    const dx = x > 0 ? 1.43 : -0.94
    dot(x + dx, h + 0.96, z + 0.81, 0.045, 1.92, steel)
    box(x + dx * 1.35, h + 1.65, z + 0.81, Math.abs(dx) * 0.7, 0.48, 0.05, ochre, [0, 0, -0.085])
  }
  // Stylised skyline, all baked into the building batch.
  const slope = new T.CylinderGeometry(0.69, 1, 1, 8)
  const dome = new T.SphereGeometry(1, 14, 6, 0, PI * 2, 0, PI / 2)
  const leaf = new T.DodecahedronGeometry(1, 0)
  for (let j = 0; j < 46; j++) {
    const az = (j / 45 - 0.5) * PI * 1.42
    const depth = 29 + random() * 14
    const x = sin(az) * depth,
      z = zMid + cos(az) * depth
    const h = -0.86 + random() * 7,
      w = 3 + random() * 3.4
    const facade = pick([0xdca582, 0xcac2a4, 0xeec58c, 0xd78e71, 0xc9a689])
    box(x, h - 6, z, w, 12, 5, facade)
    for (const s of [-1, 1]) {
      box(x, h + 0.41, z + s * 1.31, w + 0.45, 0.24, 2.8, 0xb76042, [s * 0.32, 0, 0])
      for (let k = 0; k < 3; k++) {
        box(x + s * 0.23 * w, h - 1.35 - k * 2.7, z - 2.54, 0.65, 1.36, 0.11, sea)
        box(x + (s * w) / 2, h - 1.35 - k * 2.7, z, 0.17, 1.36, 0.87, sea)
      }
    }
  }
  for (let j = 0; j < 24; j++) {
    const x = random() > 0.5 ? 12 + random() * 5.9 : -12 - random() * 5.9
    const z = zMid + random() * 14 - 5,
      h = 1.1 + random() * 5.1
    dot(x, 0, z, 0.24, 6, 0x644c42)
    add(leaf, x, h / 2, z, 0.56 + random() * 0.45, h / 2 + 0.5, 0.9, pick([0x526345, 0x314e47, 0x44694c]))
  }
  for (let j = 0; j < 11; j++) {
    const x = -19 + j * 3.7,
      z = 34 + random() * 1.65
    dot(x, 0, z, 0.17, 5, chestnut)
    add(leaf, x, 1.4, z, 1.93, 1 + random() * 1.35, 1.65, pick([0x5a7851, 0x87a95d, 0x5c7540]))
  }
  const x = 8.66,
    z = 47.5
  add(slope, x, 3.11, z, 3, 20, 3, cream)
  for (const h of [9.22, 12.92, 15.87]) dot(x, h, z, h < 12 ? 2.48 : 2.68, 0.41, clay)
  dot(x, 14.36, z, 1.87, 2.6, 0x4e747e)
  for (let i = 0; i < 8; i++)
    dot(x + 1.95 * cos((i * PI) / 4), 14.39, z + 1.95 * sin((i * PI) / 4), 0.195, 2.58, cream)
  add(dome, x, 16.04, z, 2.26, 1.79, 2.26, sea)
  dot(x, 18.07, z, 0.089, 1.33, ochre)
}
